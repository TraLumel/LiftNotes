import { Link } from 'react-router-dom'
import { useDiary } from '../entities/diary'
import { groupByWeek, totalMinutes, weekLabel } from '../entities/summary'
import { WorkoutEditor } from '../features/WorkoutEditor'
import { Message } from '../shared/Message'

export function DiaryPage() {
  const { workouts } = useDiary()
  const weeks = groupByWeek(workouts)

  return (
    <>
      <header>
        <h1>Дневник тренировок</h1>
        <WorkoutEditor />
      </header>
      {!weeks.size && <Message>В дневнике пока нет тренировок. Добавьте первое занятие.</Message>}
      {Array.from(weeks, ([start, records]) => (
        <section key={start}>
          <div className="week">
            <h2>{weekLabel(start)}</h2>
            <span>{totalMinutes(records)} мин за неделю</span>
          </div>
          <div className="panel">
            {records.map(workout => (
              <Link className="diary-row" key={workout.id} to={'/workouts/' + workout.id}>
                <time dateTime={workout.date}>
                  {workout.date.slice(-2)}
                  <small>{new Date(workout.date + 'T12:00:00').toLocaleDateString('ru-RU', { weekday: 'short' })}</small>
                </time>
                <div>
                  <strong>{workout.title}</strong>
                  <small>{workout.exercises.map(exercise => exercise.name).join(', ')}</small>
                </div>
                <span className="duration">{workout.minutes} мин</span>
                <span className="arrow" aria-hidden="true">›</span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </>
  )
}
