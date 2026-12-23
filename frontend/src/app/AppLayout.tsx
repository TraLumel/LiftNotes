import { Button, ListItemButton } from '@mui/material'
import { useCallback, useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { diaryRequest, type ChatTurn, type Recommendation, SessionExpired } from '../entities/diary'
import type { Session } from '../entities/auth'
import type { Workout, WorkoutInput } from '../entities/workouts'
import { Brand } from '../shared/Brand'
import { Message } from '../shared/Message'
import './layout.css'

const sections = [
  { path: '/', label: 'Дневник', icon: 'M5 3h15v18H5z M3 7h4 M3 12h4 M3 17h4 M11 8h5' },
  { path: '/progress', label: 'Прогресс', suffix: ' и нагрузка', icon: 'M4 19V5 M4 19h16 M8 14l4-5 3 2 5-7' },
  { path: '/recommendations', label: 'Рекомендации', icon: 'M4 4h16v13H9l-5 4z M8 9h8 M8 13h5' },
]

interface LayoutProps {
  session: Session
  onLogout: () => void
  onExpired: () => void
}

export function AppLayout({ session, onLogout, onExpired }: LayoutProps) {
  const { user, accessToken } = session
  const { pathname } = useLocation()
  const currentSection = pathname.startsWith('/workouts/') ? '/' : pathname
  const [workouts, setWorkouts] = useState<Workout[]>()
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  useEffect(() => {
    let active = true
    diaryRequest<Workout[]>(accessToken, '/workouts')
      .then(records => {
        if (active) {
          setWorkouts(records)
          setError('')
        }
      })
      .catch(err => {
        if (!active) return
        if (err instanceof SessionExpired) onExpired()
        else setError(err.message)
      })
    return () => { active = false }
  }, [accessToken, reload, onExpired])

  function refresh() {
    setError('')
    setWorkouts(undefined)
    setReload(value => value + 1)
  }

  const send = useCallback(async function send<T>(path: string, method: string, data?: unknown) {
    try {
      return await diaryRequest<T>(accessToken, path, method, data)
    } catch (err) {
      if (err instanceof SessionExpired) onExpired()
      throw err
    }
  }, [accessToken, onExpired])

  const history = useCallback(() => send<ChatTurn[]>('/chat', 'GET'), [send])
  const ask = (question: string) => send<ChatTurn>('/chat', 'POST', { question })
  const clearChat = () => send<void>('/chat', 'DELETE')

  async function save(data: WorkoutInput, id?: number) {
    if (id) await send('/workouts/' + id, 'PUT', data)
    else await send('/workouts', 'POST', data)
    refresh()
  }

  async function remove(id: number) {
    await send('/workouts/' + id, 'DELETE')
    refresh()
  }

  async function recommend(exercise: string, cardio: boolean) {
    return send<Recommendation>('/recommendations', 'POST', { exercise, cardio })
  }

  return (
    <div className="workspace">
      <aside className="sidebar">
        <Brand />
        <nav aria-label="Разделы дневника">
          {sections.map(section => (
            <ListItemButton key={section.path} component={Link} to={section.path}
              selected={currentSection === section.path}
              aria-current={currentSection === section.path ? 'location' : undefined}>
              <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true">
                <path d={section.icon} />
              </svg>
              <span>{section.label}{section.suffix && <span className="suffix">{section.suffix}</span>}</span>
            </ListItemButton>
          ))}
        </nav>
        <div className="account">
          <strong title={user.username}>{user.username}</strong>
          <Button onClick={onLogout}>Выйти</Button>
        </div>
        <Button className="refresh" onClick={refresh} disabled={!workouts}>Обновить дневник</Button>
      </aside>
      <main className="content">
        {error && <Message><p role="alert">{error}</p><Button onClick={refresh}>Повторить</Button></Message>}
        {!workouts && !error && <Message>Загрузка дневника…</Message>}
        {workouts && <Outlet context={{ workouts, save, remove, recommend, history, ask, clearChat }} />}
      </main>
    </div>
  )
}
