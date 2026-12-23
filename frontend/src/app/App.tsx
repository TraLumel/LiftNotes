import { useCallback, useEffect, useState } from 'react'
import { Button } from '@mui/material'
import { Link, Route, Routes, useNavigate } from 'react-router-dom'
import { logout, startSession, type Session } from '../entities/auth'
import { AuthPage } from '../pages/AuthPage'
import { DiaryPage } from '../pages/DiaryPage'
import { ProgressPage } from '../pages/ProgressPage'
import { RecommendationsPage } from '../pages/RecommendationsPage'
import { WorkoutPage } from '../pages/WorkoutPage'
import { AppLayout } from './AppLayout'

const accounts = new BroadcastChannel('liftnotes.account')

export function App() {
  const navigate = useNavigate()
  const [session, setSession] = useState<Session | null>()
  const [status, setStatus] = useState<'ready' | 'offline' | 'leaving' | 'logoutError'>('ready')

  const reload = useCallback(() => setSession(undefined), [])

  useEffect(() => {
    accounts.addEventListener('message', reload)
    return () => accounts.removeEventListener('message', reload)
  }, [reload])

  function changeAccount(next: Session | null) {
    setSession(next)
    accounts.postMessage('changed')
  }

  useEffect(() => {
    if (session === null || status !== 'ready') return
    let active = true
    const seconds = session?.expiresIn ?? 0
    const delay = (seconds > 30 ? seconds - 30 : seconds) * 1000
    const timer = window.setTimeout(async () => {
      try {
        const renewed = await startSession()
        if (active) setSession(renewed)
      } catch {
        if (active) setStatus('offline')
      }
    }, delay)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [session, status])

  async function signOut() {
    setStatus('leaving')
    setSession(null)
    navigate('/', { replace: true })
    try {
      await logout()
      changeAccount(null)
      setStatus('ready')
    } catch {
      setStatus('logoutError')
    }
  }

  if (status === 'offline' || status === 'logoutError') {
    return (
      <main className="auth">
        <div className="panel auth-card">
          <h1>Нет связи с сервером</h1>
          {status === 'logoutError' ? (
            <>
              <p>Выход на сервере не завершён. Повторите попытку после подключения.</p>
              <Button onClick={signOut}>Повторить выход</Button>
            </>
          ) : (
            <>
              <p>Не удалось проверить вход в дневник.</p>
              <Button onClick={() => { setSession(undefined); setStatus('ready') }}>Повторить</Button>
            </>
          )}
        </div>
      </main>
    )
  }
  if (session === undefined || status === 'leaving') {
    return <main className="auth" role="status">{status === 'leaving' ? 'Выход…' : 'Проверка входа…'}</main>
  }
  if (!session) return <AuthPage onLogin={changeAccount} />

  return (
    <Routes>
      <Route element={<AppLayout key={session.user.id} session={session} onLogout={signOut} onExpired={reload} />}>
        <Route index element={<DiaryPage />} />
        <Route path="workouts/:id" element={<WorkoutPage />} />
        <Route path="progress" element={<ProgressPage />} />
        <Route path="recommendations" element={<RecommendationsPage />} />
        <Route path="*" element={
          <>
            <h1>Страница не найдена</h1>
            <p><Link to="/">К дневнику</Link></p>
          </>
        } />
      </Route>
    </Routes>
  )
}
