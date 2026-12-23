import { Button, ListItemButton } from '@mui/material'
import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { readDiary } from '../entities/diary'
import type { Session } from '../entities/auth'
import type { Workout } from '../entities/workouts'
import { Brand } from '../shared/Brand'
import { Message } from '../shared/Message'
import './layout.css'

const sections = [
  { path: '/', label: 'Дневник', icon: 'M5 3h15v18H5z M3 7h4 M3 12h4 M3 17h4 M11 8h5' },
  { path: '/progress', label: 'Прогресс', suffix: ' и нагрузка', icon: 'M4 19V5 M4 19h16 M8 14l4-5 3 2 5-7' },
  { path: '/recommendations', label: 'Рекомендации', icon: 'M4 4h16v13H9l-5 4z M8 9h8 M8 13h5' },
]

function load(storageKey: string) {
  try {
    return readDiary(storageKey)
  } catch {
    return null
  }
}

interface LayoutProps {
  user: Session['user']
  onLogout: () => void
}

export function AppLayout({ user, onLogout }: LayoutProps) {
  const storageKey = 'liftnotes.diary.' + user.id
  const { pathname } = useLocation()
  const currentSection = pathname.startsWith('/workouts/') ? '/' : pathname
  const [workouts, setWorkouts] = useState<Workout[] | null>()
  const [error, setError] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => setWorkouts(load(storageKey)), 250)
    return () => window.clearTimeout(timer)
  }, [storageKey])

  function save(records: Workout[]) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(records))
      setWorkouts(records)
      setError(false)
      return true
    } catch {
      setError(true)
      return false
    }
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
        <small className="storage">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 4h14a2 2 0 0 1 2 2v10H3V6a2 2 0 0 1 2-2z M1 20h22" />
          </svg>
          Данные в этом браузере
        </small>
      </aside>
      <main className="content">
        {workouts === undefined && <Message>Загрузка дневника…</Message>}
        {workouts === null && (
          <Message>
            <p>Не удалось прочитать дневник. Проверьте доступ к хранилищу браузера.</p>
            <Button onClick={() => setWorkouts(load(storageKey))}>Повторить</Button>
            <Button onClick={() => {
              if (window.confirm('Удалить локальные записи и вернуть примеры?')) {
                try {
                  localStorage.removeItem(storageKey)
                  setWorkouts(load(storageKey))
                } catch {
                  setError(true)
                }
              }
            }}>Вернуть примеры</Button>
          </Message>
        )}
        {error && <p role="alert">Не удалось сохранить изменения в браузере.</p>}
        {workouts && <Outlet context={{ workouts, save }} />}
      </main>
    </div>
  )
}
