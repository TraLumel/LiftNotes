import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button } from '@mui/material'
import { WorkoutEditor } from '../features/WorkoutEditor'
import { useDiary } from '../entities/diary'
import { cardioText } from '../entities/cardio'
import { formatWeight } from '../entities/summary'

export function WorkoutPage() {
  const { workouts, remove } = useDiary()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  const { id } = useParams()
  const workout = workouts.find(item => String(item.id) === id)
  const back = <Link className="detail-back" to="/">← К дневнику</Link>
  if (!workout) return <>{back}<h1>Тренировка не найдена</h1></>

  async function deleteWorkout(recordId: number) {
    if (!window.confirm('Удалить тренировку и все её подходы?')) return
    setBusy(true)
    try {
      await remove(recordId)
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось удалить тренировку.')
      setBusy(false)
    }
  }

  const date = new Date(workout.date + 'T12:00:00')
  return (
    <>
      {back}
      <header>
        <h1>{workout.title}</h1>
        <div className="actions">
          <Button color="error" disabled={busy} onClick={() => deleteWorkout(workout.id)}>
            {busy ? 'Удаление…' : 'Удалить'}
          </Button>
          {!busy && <WorkoutEditor workout={workout} />}
        </div>
      </header>
      <p className="subline">{date.toLocaleDateString('ru-RU', { dateStyle: 'long' })} · {workout.minutes} мин</p>
      {error && <p role="alert">{error}</p>}
      {!workout.exercises.length && <p>Упражнения пока не добавлены.</p>}
      <div className="exercise-list">
        {workout.exercises.map((exercise, i) => (
          <section key={i}>
            <h2>{exercise.name}</h2>
            {exercise.cardio_minutes ? (
              <div className="panel note">{cardioText(exercise.cardio_minutes, exercise.distance_km)}</div>
            ) : <div className="panel">
              <table aria-label={exercise.name}>
                <thead><tr><th>Подход</th><th className="numeric">Вес</th><th className="numeric">Повторы</th></tr></thead>
                <tbody>{exercise.sets.map((set, index) => (
                  <tr key={index}><td>{index + 1}</td><td className="numeric">{formatWeight(set.weight)}</td><td className="numeric">{set.reps}</td></tr>
                ))}{!exercise.sets.length && <tr><td colSpan={3}>Нет подходов</td></tr>}</tbody>
              </table>
            </div>}
          </section>
        ))}
      </div>
      <section>
        <h2>Заметка</h2>
        <div className="panel note">
          <div className="muted">{workout.note || 'Нет записи'}</div>
        </div>
      </section>
    </>
  )
}
