import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button } from '@mui/material'
import { WorkoutEditor } from '../features/WorkoutEditor'
import { useDiary } from '../entities/diary'
import { formatWeight } from '../entities/summary'

export function WorkoutPage() {
  const { workouts, save } = useDiary()
  const navigate = useNavigate()
  const { id } = useParams()
  const workout = workouts.find(item => item.id === id)
  const back = <Link className="detail-back" to="/">← К дневнику</Link>
  if (!workout) return <>{back}<h1>Тренировка не найдена</h1></>

  const date = new Date(workout.date + 'T12:00:00')
  return (
    <>
      {back}
      <header>
        <h1>{workout.title}</h1>
        <div className="actions">
          <Button color="error" onClick={() => {
            if (window.confirm('Удалить тренировку и все её подходы?')) {
              if (save(workouts.filter(item => item.id !== id))) navigate('/', { replace: true })
            }
          }}>Удалить</Button>
          <WorkoutEditor workout={workout} />
        </div>
      </header>
      <p className="subline">{date.toLocaleDateString('ru-RU', { dateStyle: 'long' })} · {workout.minutes} мин</p>
      <div className="exercise-list">
        {workout.exercises.map(exercise => (
          <section key={exercise.name}>
            <h2>{exercise.name}</h2>
            <div className="panel">
              <table aria-label={exercise.name}>
                <thead><tr><th>Подход</th><th className="numeric">Вес</th><th className="numeric">Повторы</th></tr></thead>
                <tbody>{exercise.sets.map((set, index) => (
                  <tr key={index}><td>{index + 1}</td><td className="numeric">{formatWeight(set.weight)}</td><td className="numeric">{set.reps}</td></tr>
                ))}</tbody>
              </table>
            </div>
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
