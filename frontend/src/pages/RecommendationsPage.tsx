import { Button, Tab, Tabs } from '@mui/material'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AssistantChat } from '../features/AssistantChat'
import { cardioText } from '../entities/cardio'
import { type Recommendation, useDiary } from '../entities/diary'
import { exerciseHistory, exerciseOptions, formatDate, formatWeight } from '../entities/summary'
import { Message } from '../shared/Message'

export function RecommendationsPage() {
  const [params, setParams] = useSearchParams()
  const chat = params.get('tab') === 'chat'
  const [draft, setDraft] = useState('')
  function discuss(question: string) {
    setDraft(question)
    setParams({ tab: 'chat' })
  }
  const { workouts } = useDiary()
  const options = exerciseOptions(workouts)
  const [selected, setSelected] = useState('')
  const choice = options.find(option => option.label === selected) ?? options[0]
  const name = choice?.name ?? ''
  const cardio = choice?.cardio ?? false
  const recent = name ? exerciseHistory(workouts, name, cardio).slice(-5) : []
  return (
    <>
      <h1>Рекомендации</h1>
      <Tabs value={chat ? 1 : 0} aria-label="Рекомендации"
        onChange={(_, value) => setParams(value ? { tab: 'chat' } : {})}
        sx={{ my: 2, borderBottom: 1, borderColor: 'divider' }}>
        <Tab label="Анализ упражнений" sx={{ textTransform: 'none', px: 1.5 }} />
        <Tab label="ИИ-ассистент" sx={{ textTransform: 'none', px: 1.5 }} />
      </Tabs>
      <div hidden={chat} role="tabpanel">
        <p className="subline">Для анализа берём до пяти последних тренировок с выбранным упражнением.</p>
        {!name ? (
          <Message>Добавьте упражнение в <Link to="/">дневник</Link>, чтобы отслеживать результаты.</Message>
        ) : (
          <section>
            <label className="selector">Упражнение
              <select value={choice.label} onChange={event => setSelected(event.target.value)}>
                {options.map(item => <option key={item.label}>{item.label}</option>)}
              </select>
            </label>
            <Comparison key={choice.label} discuss={discuss} name={name} cardio={cardio} recent={recent} />
          </section>
        )}
      </div>
      <div hidden={!chat} role="tabpanel">
        <AssistantChat active={chat} draft={draft} setDraft={setDraft} />
      </div>
    </>
  )
}

interface ComparisonProps {
  discuss: (question: string) => void
  name: string
  cardio: boolean
  recent: ReturnType<typeof exerciseHistory>
}

function Comparison({ discuss, name, cardio, recent }: ComparisonProps) {
  const { recommend } = useDiary()
  const [result, setResult] = useState<Recommendation>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function generate() {
    setBusy(true)
    setError('')
    try {
      setResult(await recommend(name, cardio))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось получить совет.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {recent.length > 0 && (
        <div className="panel">
          <table aria-label="Тренировки для сравнения">
            <thead><tr><th>Тренировка</th><th>{cardio ? 'Время и показатели' : 'Вес × повторы'}</th></tr></thead>
            <tbody>{recent.map(({ workout, exercise }) => (
              <tr key={workout.id}>
                <td><Link to={'/workouts/' + workout.id}>{formatDate(workout.date)}</Link></td>
                <td>{exercise.cardio_minutes ? cardioText(exercise.cardio_minutes, exercise.distance_km)
                  : exercise.sets.map(set => formatWeight(set.weight) + ' × ' + set.reps).join(', ')}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {recent.length < 2 ? (
        <Message>Для сравнения нужны хотя бы две тренировки с этим упражнением.</Message>
      ) : (
        <section className="note advice">
          <h2>{result ? 'Как изменился результат' : 'Совет на следующую тренировку'}</h2>
          <div aria-live="polite">
            {result && (
              <>
                <p>{result.summary}</p>
                <h2>Цель на следующее занятие</h2>
                <p className="target">{result.target}</p>
                <p>{result.reason}</p>
                {result.advice ? <p><strong>Совет ассистента. </strong>{result.advice}</p>
                  : <p>Совет модели недоступен. Цель рассчитана по дневнику.</p>}
              </>
            )}
            {error && <p role="alert">{error}</p>}
            {busy && <p>Модель сравнивает результаты. Первый запуск может занять около минуты.</p>}
          </div>
          <div className="actions">
            <Button variant="contained" disabled={busy} onClick={generate}>
              {busy ? 'Анализ…' : result ? 'Обновить совет' : 'Получить совет'}
            </Button>
            {result && <Button disabled={busy} onClick={() => discuss(
              'Как лучше выполнить эту цель? Упражнение «' + name + '». Цель — ' + result.target + '.'
            )}>Обсудить в чате</Button>}
          </div>
        </section>
      )}
    </>
  )
}
