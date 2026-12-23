import { Link } from 'react-router-dom'
import { cardioText } from '../entities/cardio'
import { useDiary } from '../entities/diary'
import { useState } from 'react'
import { Message } from '../shared/Message'
import { exerciseHistory, exerciseOptions, totalMinutes, formatDate, formatNumber, groupByWeek, weekLabel } from '../entities/summary'

function Change({ values, unit }: { values: number[], unit: string }) {
  if (values.length < 2) return null
  const difference = values[values.length - 1] - values[0]
  return <p className="summary">Изменение за период · {difference > 0 ? '+' : ''}{formatNumber(difference)} {unit}</p>
}

export function ProgressPage() {
  const { workouts } = useDiary()
  const options = exerciseOptions(workouts)
  const [selected, setSelected] = useState('')
  const choice = options.find(option => option.label === selected) ?? options[0]
  const name = choice?.name ?? ''
  const cardio = choice?.cardio ?? false
  const history = exerciseHistory(workouts, name, cardio)
  const weeks = Array.from(groupByWeek(workouts), ([start, records]) => ({
    start, count: records.length, minutes: totalMinutes(records),
  }))
  const weights = history.map(row => row.maxWeight).filter(value => value > 0)
  const repetitions = history.map(row => row.maxReps).filter(value => value > 0)

  if (!workouts.length) return (
    <>
      <h1>Прогресс и нагрузка</h1>
      <Message>Для сравнения добавьте тренировку в <Link to="/">дневник</Link>.</Message>
    </>
  )

  return (
    <>
      <h1>Прогресс и нагрузка</h1>
      {options.length === 0 ? <Message>Добавьте упражнения в карточке тренировки.</Message> : <section>
        <label className="selector">Упражнение
          <select value={choice.label} onChange={event => setSelected(event.target.value)}>
            {options.map(item => <option key={item.label}>{item.label}</option>)}
          </select>
        </label>
        <div className="panel">
          <table aria-label="Результаты по тренировкам">
            <thead>
              <tr>
                <th>Тренировка</th>
                {cardio && <th>Время и показатели</th>}
                {weights.length > 0 && <th className="numeric">Макс. вес, кг</th>}
                {repetitions.length > 0 && <th className="numeric">Свой вес, макс. повторов</th>}
              </tr>
            </thead>
            <tbody>
              {history.map(({ workout, exercise, maxWeight, maxReps }) => (
                <tr key={workout.id}>
                  <td><Link to={'/workouts/' + workout.id}>{formatDate(workout.date)}</Link></td>
                  {exercise.cardio_minutes && <td>{cardioText(exercise.cardio_minutes, exercise.distance_km)}</td>}
                  {weights.length > 0 && <td className="numeric">{maxWeight ? formatNumber(maxWeight) : '—'}</td>}
                  {repetitions.length > 0 && <td className="numeric">{maxReps || '—'}</td>}
                </tr>
              ))}
              {!history.length && <tr><td colSpan={2}>Пока нет тренировок для сравнения.</td></tr>}
            </tbody>
          </table>
          {cardio && <Change values={history.map(row => row.exercise.cardio_minutes ?? 0)} unit="мин" />}
          <Change values={weights} unit="кг" />
          <Change values={repetitions} unit="повт." />
        </div>
      </section>}
      <section>
        <h2>Тренировки по неделям</h2>
        <div className="panel">
          <table aria-label="Количество и длительность тренировок за неделю">
            <thead><tr><th>Неделя</th><th className="numeric">Занятия</th><th className="numeric">Время, мин</th></tr></thead>
            <tbody>
              {weeks.map(week => (
                <tr key={week.start}>
                  <td>{weekLabel(week.start)}</td>
                  <td className="numeric">{week.count}</td>
                  <td className="numeric">{formatNumber(week.minutes)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}
