export interface Session {
  user: { id: string, username: string }
  accessToken: string
  expiresIn: number
}

interface Credentials {
  username: string
  password: string
}

async function request(path: string, options: RequestInit) {
  let response: Response
  try {
    response = await fetch('/auth/' + path, { ...options, signal: AbortSignal.timeout(10000) })
  } catch {
    throw new Error('Нет связи с сервером. Повторите попытку.')
  }
  if (response.status === 401) return null
  if (!response.ok) {
    if (response.status === 409) throw new Error('Этот логин уже занят.')
    if (response.status === 422) throw new Error('Проверьте логин и длину пароля.')
    throw new Error('Сервер недоступен. Попробуйте ещё раз.')
  }
  if (response.status === 204) return
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Сервер вернул неожиданный ответ.')
  }
  return response.json()
}

export async function startSession(credentials?: Credentials, register = false): Promise<Session | null> {
  const options = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
  }
  if (register) await request('register', options)
  const tokens = await request(credentials ? 'login' : 'refresh', options)
  if (!tokens) return null

  const user = await request('me', { headers: { Authorization: 'Bearer ' + tokens.access_token } })
  if (!user) return null
  return { user, accessToken: tokens.access_token, expiresIn: tokens.expires_in }
}

export async function logout() {
  await request('logout', { method: 'POST' })
}
