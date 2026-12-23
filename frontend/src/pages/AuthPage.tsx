import { Button } from '@mui/material'
import { useState, type FormEvent } from 'react'
import { startSession, type Session } from '../entities/auth'
import { Brand } from '../shared/Brand'
import './auth.css'

export function AuthPage({ onLogin }: { onLogin: (session: Session) => void }) {
  const [register, setRegister] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const username = String(form.get('username')).trim()
    const password = String(form.get('password'))
    if (!/^[a-zA-Z0-9_]{3,32}$/.test(username)) {
      return setError('Логин должен содержать от 3 до 32 латинских букв, цифр или знаков _.')
    }
    if (password.length < 8 || password.length > 128) {
      return setError('Длина пароля должна быть от 8 до 128 символов.')
    }
    if (register && password !== form.get('repeat')) return setError('Пароли не совпадают.')

    setBusy(true)
    try {
      const session = await startSession({ username, password }, register)
      if (session) onLogin(session)
      else setError('Неверный логин или пароль.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось войти в аккаунт.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth">
      <div className="panel auth-card">
        <Brand />
        <h1>{register ? 'Регистрация' : 'Вход в дневник'}</h1>
        <form key={String(register)} onSubmit={submit} onChange={() => setError('')} noValidate>
          <label>Логин
            <input name="username" autoComplete="username" autoCapitalize="none" maxLength={32} required />
            {register && <small>От 3 символов. Латинские буквы, цифры и знак _</small>}
          </label>
          <label>Пароль
            <input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} required />
            {register && <small>От 8 до 128 символов</small>}
          </label>
          {register && <label>Повторите пароль
            <input name="repeat" type="password" autoComplete="new-password" required />
          </label>}
          {error && <div role="alert">{error}</div>}
          <Button type="submit" variant="contained" size="large" disabled={busy}>
            {busy ? 'Подождите…' : register ? 'Создать аккаунт' : 'Войти'}
          </Button>
        </form>
        <div className="auth-switch">
          {register ? 'Уже есть аккаунт?' : 'Нет аккаунта?'}
          <Button disabled={busy} onClick={() => { setRegister(!register); setError('') }}>
            {register ? 'Войти' : 'Зарегистрироваться'}
          </Button>
        </div>
      </div>
    </main>
  )
}
