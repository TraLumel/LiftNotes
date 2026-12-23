import { Button } from '@mui/material'
import { useEffect, useRef, useState } from 'react'
import { type ChatTurn, useDiary } from '../entities/diary'
import './chat.css'

interface ChatProps {
  active: boolean
  draft: string
  setDraft: (text: string) => void
}

export function AssistantChat({ active, draft, setDraft }: ChatProps) {
  const { history, ask, clearChat, workouts } = useDiary()
  const [turns, setTurns] = useState<ChatTurn[]>()
  const [pending, setPending] = useState('')
  const [clearing, setClearing] = useState(false)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const log = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const busy = !!pending || clearing

  useEffect(() => {
    if (!active || turns) return
    let current = true
    history().then(data => {
      if (current) setTurns(data)
    }).catch(err => {
      if (current) setError(err.message)
    })
    return () => { current = false }
  }, [active, history, retry, turns])

  useEffect(() => {
    if (!active || !log.current) return
    const latest = log.current.querySelector<HTMLElement>('div:last-child > .answer')
    log.current.scrollTop = latest ? latest.offsetTop - 6 : log.current.scrollHeight
  }, [active, turns, pending])

  async function submit() {
    const question = draft.trim()
    if (!question || !turns || busy) return
    setError('')
    setPending(question)
    setDraft('')
    try {
      const turn = await ask(question)
      setTurns([...turns, turn].slice(-30))
    } catch (err) {
      setDraft(question)
      setError(err instanceof Error ? err.message : 'Не удалось отправить сообщение.')
    } finally {
      setPending('')
    }
  }

  async function clear() {
    if (!window.confirm('Удалить всю переписку с ассистентом? Тренировки сохранятся.')) return
    setClearing(true)
    setError('')
    try {
      await clearChat()
      setTurns([])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось очистить чат.')
    } finally {
      setClearing(false)
    }
  }

  const prompts = [
    workouts.length ? 'Что изменилось за последние тренировки?' : 'Как начать вести дневник тренировок?',
    'Как правильно выполнять подтягивания?',
    'Чем заменить приседания со штангой?',
  ]
  return (
    <section className="panel chat" aria-label="Чат с ассистентом">
      <header>
        <span>{workouts.length ? 'Ассистент учитывает до 12 последних тренировок' : 'Можно спросить о технике без записей в дневнике'}</span>
        {!!turns?.length && <Button size="small" disabled={busy} onClick={clear}>Очистить чат</Button>}
      </header>
      <div className="chat-log" ref={log} role="log" aria-label="Переписка">
        {!turns && !error && <p>Загрузка переписки…</p>}
        {turns?.length === 0 && !pending && (
          <div className="suggestions">
            <h2>Что хотите обсудить?</h2>
            {prompts.map(text => <Button key={text} variant="outlined" onClick={() => {
              setDraft(text)
              field.current?.focus()
            }}>{text}</Button>)}
          </div>
        )}
        {turns?.map(turn => (
          <div key={turn.id}>
            <p className="question">{turn.question}</p>
            <p className="answer"><strong>Ассистент</strong>{turn.answer}</p>
          </div>
        ))}
        {pending && <div><p className="question">{pending}</p><p role="status">Ассистент готовит ответ…</p></div>}
      </div>
      {error && <div className="chat-error" role="alert">{error}
        {!turns && <Button onClick={() => { setError(''); setRetry(retry + 1) }}>Повторить</Button>}
      </div>}
      <form onSubmit={event => { event.preventDefault(); void submit() }}>
        <textarea ref={field} rows={2} aria-label="Вопрос ассистенту" placeholder="Задать вопрос о тренировках"
          value={draft} maxLength={800} readOnly={busy} onChange={event => setDraft(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault()
              void submit()
            }
          }} />
        <Button type="submit" variant="contained" disabled={busy || !turns || !draft.trim()}>Отправить</Button>
      </form>
      <small>Локальная модель · Ollama. Ответы могут содержать ошибки.</small>
    </section>
  )
}
