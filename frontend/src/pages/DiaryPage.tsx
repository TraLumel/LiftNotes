import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useDiary } from '../entities/diary'
import { formatDate, groupByWeek, totalMinutes, weekLabel } from '../entities/summary'
import type { Workout } from '../entities/workouts'
import { WorkoutCalendar } from '../features/WorkoutCalendar'
import { WorkoutEditor } from '../features/WorkoutEditor'
import { Message } from '../shared/Message'

export function DiaryPage() {
  const { workouts } = useDiary()

  return (
    <>
      <header>
        <h1>Дневник тренировок</h1>
        <WorkoutEditor />
      </header>
      {workouts.length > 0
        ? <DiaryList key={workouts.length} workouts={workouts} />
        : <Message>В дневнике пока нет тренировок. Добавьте первое занятие.</Message>}
    </>
  )
}

function DiaryList({ workouts }: { workouts: Workout[] }) {
  const [day, setDay] = useState('')
  const [showCalendar, setShowCalendar] = useState(false)
  const weeks = groupByWeek(day ? workouts.filter(item => item.date === day) : workouts)

  return (
    <div className="diary">
      <button className="toggle-calendar" aria-expanded={showCalendar} onClick={() => setShowCalendar(!showCalendar)}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="5" width="18" height="16" rx="3" /><path d="M7 3v4 M17 3v4 M3 10h18" />
        </svg>
        {showCalendar ? 'Скрыть календарь' : 'Календарь'}
      </button>
      <div className="weeks">
        {day && <button className="clear-date" onClick={() => setDay('')}>← Все тренировки</button>}
        {Array.from(weeks, ([start, records]) => (
          <section key={start}>
            <div className="week">
              <h2>{day ? formatDate(day) + ' ' + day.slice(0, 4) : weekLabel(start)}</h2>
              <span>{totalMinutes(records)} мин за {day ? 'день' : 'неделю'}</span>
            </div>
            <div className="panel">
              {records.map(workout => <DiaryRow key={workout.id} workout={workout} />)}
            </div>
          </section>
        ))}
      </div>
      <WorkoutCalendar workouts={workouts} day={day} onSelect={setDay} />
    </div>
  )
}

function DiaryRow({ workout }: { workout: Workout }) {
  const date = new Date(workout.date + 'T12:00:00')
  return (
    <Link className="diary-row" to={'/workouts/' + workout.id}>
      <time dateTime={workout.date}>
        {workout.date.slice(-2)}
        <small>{date.toLocaleDateString('ru-RU', { weekday: 'short' })}</small>
      </time>
      <div>
        <strong>{workout.title}</strong>
        <small>{workout.exercises.map(exercise => exercise.name).join(', ')}</small>
      </div>
      <span className="duration">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />
        </svg>
        {workout.minutes} мин
      </span>
      <svg className="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
    </Link>
  )
}
