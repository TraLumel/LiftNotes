import { Button, Dialog, DialogTitle } from '@mui/material'
import { useState, type FormEvent } from 'react'
import { useDiary } from '../entities/diary'
import { cardioText, distanceFromInput } from '../entities/cardio'
import { exerciseNames } from '../entities/summary'
import type { Exercise, Workout } from '../entities/workouts'
import './editor.css'

function blankExercise() {
  return { name: '', cardio: false, duration: '', mode: 'distance', value: '', sets: [{ weight: '', reps: '' }] }
}

function today() {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

interface EditorProps {
  workout?: Workout
}

export function WorkoutEditor({ workout }: EditorProps) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  return (
    <>
      <Button variant="contained" onClick={() => setOpen(true)}>
        {workout ? 'Изменить' : '+ Новая тренировка'}
      </Button>
      <Dialog open={open} onClose={() => { if (!busy) setOpen(false) }} fullWidth maxWidth="sm">
        <DialogTitle>{workout ? 'Изменить тренировку' : 'Новая тренировка'}</DialogTitle>
        <WorkoutForm busy={busy} setBusy={setBusy} workout={workout} close={() => setOpen(false)} />
      </Dialog>
    </>
  )
}

interface FormProps extends EditorProps {
  close: () => void
  busy: boolean
  setBusy: (value: boolean) => void
}

function WorkoutForm({ workout, close, busy, setBusy }: FormProps) {
  const { workouts, save } = useDiary()
  const [error, setError] = useState('')
  const [exercises, setExercises] = useState(() => workout?.exercises.length ? workout.exercises.map(exercise => ({
    name: exercise.name,
    cardio: !!exercise.cardio_minutes,
    duration: String(exercise.cardio_minutes ?? ''),
    mode: 'distance',
    value: exercise.distance_km ? String(Number(exercise.distance_km.toFixed(6))) : '',
    sets: !exercise.sets.length ? blankExercise().sets : exercise.sets.map(set => ({ weight: set.weight === 0 ? '' : String(set.weight), reps: String(set.reps) })),
  })) : [blankExercise()])

  const [total, setTotal] = useState(String(workout?.minutes ?? ''))
  const onlyCardio = exercises.every(item => item.cardio)
  const cardioTotal = exercises.reduce((sum, item) => sum + (item.cardio ? Number(item.duration) : 0), 0)

  function changeExercise(index: number, fields: Partial<ReturnType<typeof blankExercise>>) {
    setExercises(exercises.map((item, i) => i === index ? { ...item, ...fields } : item))
  }

  function changeSet(i: number, j: number, field: 'weight' | 'reps', value: string) {
    const copy = structuredClone(exercises)
    copy[i].sets[j][field] = value
    setExercises(copy)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    const title = String(form.get('title')).trim()
    const date = String(form.get('date'))
    const minutes = !total && onlyCardio ? cardioTotal : Number(total)
    const note = String(form.get('note')).trim()

    if (!title) return setError('Введите название тренировки.')
    if (!date || date < '0001-01-01' || date > today() || date.length !== 10) {
      return setError('Выберите дату не позднее сегодняшней.')
    }
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
      return setError('Длительность должна быть от 1 до 1440 минут.')
    }

    const items: Exercise[] = []
    for (const exercise of exercises) {
      const name = exercise.name.trim()
      if (!name) return setError('Укажите название каждого упражнения.')
      if (items.some(item => item.name.toLowerCase() === name.toLowerCase())) {
        return setError('Упражнение уже есть. Добавьте подход к нему.')
      }
      if (exercise.cardio) {
        const duration = Number(exercise.duration || (exercises.length === 1 ? total : ''))
        if (!Number.isInteger(duration) || duration < 1 || duration > 1440) {
          return setError(name + ': укажите длительность кардио в целых минутах.')
        }
        const distance = distanceFromInput(duration, exercise.mode, exercise.value)
        if (distance !== null && (!Number.isFinite(distance) || distance < 0.001 || distance > 10000)) {
          return setError(exercise.mode === 'pace' ? 'Введите темп в формате 6:30.' : 'Проверьте дистанцию или скорость.')
        }
        items.push({ name, cardio_minutes: duration, distance_km: distance, sets: [] })
        continue
      }
      const sets = []
      for (const set of exercise.sets) {
        const input = set.weight.trim()
        const weight = input === '' ? 0 : Number(input.replace(',', '.'))
        const reps = Number(set.reps)
        if (input && (!/^\d+([.,]\d+)?$/.test(input) || !Number.isFinite(weight))) {
          return setError(name + ': укажите вес от 0 кг или оставьте поле пустым.')
        }
        if (!/^\d+$/.test(set.reps.trim()) || reps < 1 || reps > 10000) {
          return setError(name + ': укажите целое число повторений от 1 до 10000.')
        }
        sets.push({ weight, reps })
      }
      items.push({ name, sets })
    }

    if (cardioTotal > minutes) return setError('Кардио не может быть дольше всей тренировки.')
    setBusy(true)
    try {
      await save({ title, date, minutes, note: note || null, exercises: items }, workout?.id)
      close()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить тренировку.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="editor" onSubmit={submit} onChange={() => setError('')} noValidate>
      <div className="fields" inert={busy}>
        <label>Название
          <input autoFocus name="title" defaultValue={workout?.title} maxLength={100} placeholder="Верх тела" />
        </label>
        <div className="pair">
          <label>Дата<input type="date" name="date" max={today()} defaultValue={workout?.date ?? today()} /></label>
          <label>Всего минут<input name="minutes" type="number" min="1" max="1440"
            value={total} onChange={event => setTotal(event.target.value)}
            placeholder={onlyCardio && cardioTotal ? String(cardioTotal) : 'За всё занятие'} /></label>
        </div>
        <datalist id="cardio-names">
          <option value="Беговая дорожка" />
          <option value="Эллипсоид" />
          <option value="Велотренажёр" />
        </datalist>
        <datalist id="names">
          {exerciseNames(workouts).map(name => <option key={name} value={name} />)}
        </datalist>
        {exercises.map((exercise, i) => {
          const duration = Number(exercise.duration || (exercises.length === 1 ? total : ''))
          const distance = distanceFromInput(duration, exercise.mode, exercise.value)
          return (
            <fieldset key={i}>
              <div className="line exercise-heading">
                <label>Тип
                  <select value={exercise.cardio ? 'cardio' : 'strength'}
                    onChange={event => changeExercise(i, { cardio: event.target.value === 'cardio' })}>
                    <option value="strength">Силовое</option>
                    <option value="cardio">Кардио</option>
                  </select>
                </label>
                <label>Упражнение {i + 1}
                  <input list={exercise.cardio ? 'cardio-names' : 'names'} value={exercise.name} maxLength={100}
                    placeholder={exercise.cardio ? 'Беговая дорожка' : 'Название упражнения'}
                    onChange={event => changeExercise(i, { name: event.target.value })} />
                </label>
                {exercises.length > 1 && <Button color="error" onClick={() =>
                  setExercises(exercises.filter((_, index) => index !== i))}>Убрать</Button>}
              </div>
              {exercise.cardio ? (
                <>
                  <div className="line cardio-fields">
                    <label>Минуты
                      <input type="number" min="1" max="1440" value={exercise.duration}
                        placeholder={exercises.length === 1 ? total : ''}
                        onChange={event => changeExercise(i, { duration: event.target.value })} />
                    </label>
                    <label>Единицы
                      <select value={exercise.mode} onChange={event => changeExercise(i, { mode: event.target.value, value: '' })}>
                        <option value="distance">Км</option>
                        <option value="speed">Км/ч</option>
                        <option value="pace">Мин/км</option>
                      </select>
                    </label>
                    <label>{exercise.mode === 'pace' ? 'Темп' : exercise.mode === 'speed' ? 'Скорость' : 'Дистанция'}
                      <input value={exercise.value} inputMode={exercise.mode === 'pace' ? 'text' : 'decimal'}
                        placeholder={exercise.mode === 'pace' ? '6:30' : 'Необяз.'}
                        onChange={event => changeExercise(i, { value: event.target.value })} />
                    </label>
                  </div>
                  <small className="muted">{duration > 0 && distance !== null && distance > 0 && Number.isFinite(distance)
                    ? cardioText(duration, distance) : 'Можно записать только время.'}</small>
                </>
              ) : (
                <>
                  <small className="muted">Без утяжеления оставьте вес пустым. Иначе укажите вес груза.</small>
                  {exercise.sets.map((set, j) => (
                    <div className="line" key={j}>
                      <span>№ {j + 1}</span>
                      <label>Вес, кг
                        <input placeholder="Свой вес" value={set.weight} inputMode="decimal" onChange={event => changeSet(i, j, 'weight', event.target.value)} />
                      </label>
                      <label>Повторы
                        <input value={set.reps} inputMode="numeric" onChange={event => changeSet(i, j, 'reps', event.target.value)} />
                      </label>
                      {exercise.sets.length > 1 && <button type="button" className="remove" aria-label="Убрать подход"
                        onClick={() => {
                          const copy = structuredClone(exercises)
                          copy[i].sets.splice(j, 1)
                          setExercises(copy)
                        }}>×</button>}
                    </div>
                  ))}
                  <Button onClick={() => {
                    const copy = structuredClone(exercises)
                    copy[i].sets.push({ ...exercise.sets[exercise.sets.length - 1] })
                    setExercises(copy)
                  }}>+ Подход</Button>
                </>
              )}
            </fieldset>
          )
        })}
        <Button variant="outlined" onClick={() => setExercises([...exercises, blankExercise()])}>
          + Упражнение
        </Button>
        <label>Заметка
          <textarea name="note" rows={2} defaultValue={workout?.note ?? ''} maxLength={1000} />
        </label>
      </div>
      <footer>
        {error && <div role="alert">{error}</div>}
        <Button disabled={busy} onClick={close}>Отмена</Button>
        <Button disabled={busy} variant="contained" type="submit">{busy ? 'Сохранение…' : 'Сохранить'}</Button>
      </footer>
    </form>
  )
}
