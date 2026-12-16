import { useState } from 'react'
import type { Workout } from '../entities/workouts'
import { formatDate, totalMinutes } from '../entities/summary'
import './calendar.css'

interface CalendarProps {
  workouts: Workout[]
  day: string
  onSelect: (date: string) => void
}

export function WorkoutCalendar({ workouts, day, onSelect }: CalendarProps) {
  const latest = workouts.reduce((date, item) => item.date > date ? item.date : date, '')
  const [month, setMonth] = useState(() => new Date(latest.slice(0, 7) + '-01T12:00:00Z'))
  const prefix = month.toISOString().slice(0, 7)
  const records = workouts.filter(item => item.date.startsWith(prefix))
  const activeDays = new Set(records.map(item => item.date))
  const offset = (month.getUTCDay() + 6) % 7
  const last = new Date(month)
  last.setUTCMonth(last.getUTCMonth() + 1, 0)

  function move(step: number) {
    const next = new Date(month)
    next.setUTCMonth(next.getUTCMonth() + step)
    setMonth(next)
    onSelect('')
  }

  return (
    <aside className="panel calendar" aria-label="Календарь тренировок">
      <div className="month">
        <h2 aria-live="polite">{month.toLocaleDateString('ru-RU', { month: 'long', timeZone: 'UTC' })} {prefix.slice(0, 4)}</h2>
        <button aria-label="Предыдущий месяц" disabled={prefix === '0001-01'} onClick={() => move(-1)}>‹</button>
        <button aria-label="Следующий месяц" disabled={prefix === '9999-12'} onClick={() => move(1)}>›</button>
      </div>
      <div className="days">
        {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(label => <small key={label}>{label}</small>)}
        {Array.from({ length: last.getUTCDate() }, (_, index) => {
          const date = prefix + '-' + String(index + 1).padStart(2, '0')
          return (
            <button key={date} style={{ gridColumnStart: index === 0 ? offset + 1 : undefined }}
              disabled={!activeDays.has(date)} aria-pressed={day === date} aria-label={formatDate(date)}
              onClick={() => onSelect(day === date ? '' : date)}>
              {index + 1}
            </button>
          )
        })}
      </div>
      <dl className="totals">
        <div><dt>Тренировок</dt><dd>{records.length}</dd></div>
        <div><dt>Общее время</dt><dd>{totalMinutes(records)} <span>мин</span></dd></div>
      </dl>
    </aside>
  )
}
