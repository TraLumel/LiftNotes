import { benchPress } from '../entities/workouts'
import { Link } from 'react-router-dom'
import { useDiary } from '../entities/diary'
import { exerciseHistory, formatDate, formatWeight } from '../entities/summary'

export function RecommendationsPage() {
  const { workouts } = useDiary()
  const recent = exerciseHistory(workouts, benchPress).slice(-2)
  const latest = recent.at(-1)
  return (
    <>
      <h1>Рекомендации</h1>
      <p className="subline">Пример рекомендации по результатам двух последних тренировок с жимом.</p>
      {recent.length < 2 || !latest ? (
        <p className="panel note">Для сравнения нужны два занятия с жимом штанги лёжа.</p>
      ) : (
        <section>
          <div className="note advice">
            <h2>Жим штанги лёжа</h2>
            <p>В следующий раз запиши вес и повторы каждого подхода. Сравни их с результатом за {formatDate(latest.workout.date)}.</p>
          </div>
          <h2>Тренировки для сравнения</h2>
          <div className="panel">
            <table aria-label="Тренировки для сравнения">
              <thead><tr><th>Тренировка</th><th>Подходы в жиме</th></tr></thead>
              <tbody>{recent.map(({ workout, exercise }) => (
                <tr key={workout.id}>
                  <td><Link to={'/workouts/' + workout.id}>{formatDate(workout.date)}</Link></td>
                  <td>{exercise.sets.map(set => formatWeight(set.weight) + ' × ' + set.reps).join(', ')}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>
      )}
    </>
  )
}
