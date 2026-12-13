import { Button, Dialog, DialogTitle } from '@mui/material'
import { useState, type FormEvent } from 'react'
import { useDiary } from '../entities/diary'
import { exerciseNames } from '../entities/summary'
import type { Exercise, Workout } from '../entities/workouts'
import './editor.css'

function blankExercise() {
  return { name: '', sets: [{ weight: '', reps: '' }] }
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
  return (
    <>
      <Button variant="contained" onClick={() => setOpen(true)}>
        {workout ? 'Изменить' : '+ Новая тренировка'}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>{workout ? 'Изменить тренировку' : 'Новая тренировка'}</DialogTitle>
        <WorkoutForm workout={workout} close={() => setOpen(false)} />
      </Dialog>
    </>
  )
}

function WorkoutForm({ workout, close }: EditorProps & { close: () => void }) {
  const { workouts, save } = useDiary()
  const [error, setError] = useState('')
  const [exercises, setExercises] = useState(() => workout ? workout.exercises.map(exercise => ({
    name: exercise.name,
    sets: exercise.sets.map(set => ({ weight: set.weight === 0 ? '' : String(set.weight), reps: String(set.reps) })),
  })) : [blankExercise()])

  function changeSet(i: number, j: number, field: 'weight' | 'reps', value: string) {
    const copy = structuredClone(exercises)
    copy[i].sets[j][field] = value
    setExercises(copy)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const title = String(form.get('title')).trim()
    const date = String(form.get('date'))
    const minutes = Number(form.get('minutes'))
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

    const record = { id: workout?.id ?? crypto.randomUUID(), title, date, minutes, note, exercises: items }
    const records = workout
      ? workouts.map(item => item.id === workout.id ? record : item)
      : [record, ...workouts]
    if (save(records)) close()
    else setError('Не удалось сохранить тренировку. Проверьте свободное место в браузере.')
  }

  return (
    <form className="editor" onSubmit={submit} onChange={() => setError('')} noValidate>
      <div className="fields">
        <label>Название
          <input name="title" defaultValue={workout?.title} maxLength={100} placeholder="Верх тела" />
        </label>
        <div className="pair">
          <label>Дата<input type="date" name="date" max={today()} defaultValue={workout?.date ?? today()} /></label>
          <label>Длительность, мин<input name="minutes" type="number" min="1" max="1440" defaultValue={workout?.minutes} /></label>
        </div>
        <small className="muted">Для упражнений со своим весом оставьте вес пустым. Если есть утяжеление, укажите только его вес.</small>
        <datalist id="names">
          {exerciseNames(workouts).map(name => <option key={name} value={name} />)}
        </datalist>
        {exercises.map((exercise, i) => (
          <fieldset key={i}>
            <div className="line">
              <label>Упражнение {i + 1}
                <input list="names" value={exercise.name} maxLength={100} placeholder="Название упражнения"
                  onChange={event => {
                    const copy = structuredClone(exercises)
                    copy[i].name = event.target.value
                    setExercises(copy)
                  }} />
              </label>
              {exercises.length > 1 && <Button color="error" onClick={() =>
                setExercises(exercises.filter((_, index) => index !== i))}>Убрать</Button>}
            </div>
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
          </fieldset>
        ))}
        <Button variant="outlined" onClick={() => setExercises([...exercises, blankExercise()])}>
          + Упражнение
        </Button>
        <label>Заметка
          <textarea name="note" rows={2} defaultValue={workout?.note} maxLength={1000} />
        </label>
      </div>
      <footer>
        {error && <div role="alert">{error}</div>}
        <Button onClick={close}>Отмена</Button>
        <Button variant="contained" type="submit">Сохранить</Button>
      </footer>
    </form>
  )
}
