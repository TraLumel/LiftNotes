import { useOutletContext } from 'react-router-dom'
import type { Workout, WorkoutInput } from './workouts'

export interface Recommendation {
  summary: string
  target: string
  reason: string
  advice: string | null
}

export interface ChatTurn {
  id: number
  question: string
  answer: string
}

interface Diary {
  workouts: Workout[]
  save: (data: WorkoutInput, id?: number) => Promise<void>
  remove: (id: number) => Promise<void>
  history: () => Promise<ChatTurn[]>
  ask: (question: string) => Promise<ChatTurn>
  clearChat: () => Promise<void>
  recommend: (exercise: string, cardio: boolean) => Promise<Recommendation>
}

export function useDiary() {
  return useOutletContext<Diary>()
}

export async function diaryRequest<T>(token: string, path: string, method = 'GET', data?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch('/api' + path, {
      method,
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(path === '/recommendations' || path === '/chat' ? 95000 : 15000),
    })
  } catch {
    throw new Error('Нет ответа от сервера. Проверьте соединение и повторите попытку.')
  }

  if (response.status === 401) throw new SessionExpired()
  if (response.status === 403) throw new Error('Недостаточно прав для этого действия.')
  if (response.status === 404) throw new Error('Запись недоступна. Обновите дневник.')
  if (response.status === 422) {
    const { detail } = await response.json()
    if (typeof detail === 'string') throw new Error(detail)
    const field = detail[0]?.loc.at(-1)
    const messages: Record<string, string> = {
      question: 'Введите вопрос длиной до 800 символов.',
      title: 'Проверьте название тренировки.',
      date: 'Проверьте дату тренировки.',
      minutes: 'Укажите длительность от 1 до 1440 минут.',
      distance_km: 'Проверьте дистанцию в километрах.',
      cardio_minutes: 'Проверьте длительность кардио.',
      weight: 'Проверьте вес в подходах.',
      reps: 'Укажите от 1 до 10000 повторений.',
      exercises: 'Проверьте список упражнений и уберите повторы.',
    }
    throw new Error(messages[field] || 'Проверьте данные тренировки.')
  }
  if (!response.ok) {
    if (path === '/chat' && method === 'POST') {
      if (response.status === 502) throw new Error('Ответ модели оборвался. Попробуйте ещё раз.')
      if (response.status === 503) throw new Error('Нет ответа от Ollama. Проверьте, запущена ли модель.')
    }
    throw new Error('Сервер недоступен. Повторите попытку позже.')
  }
  if (response.status === 204) return undefined as T
  return response.json()
}

export class SessionExpired extends Error {
  constructor() {
    super('Сессия завершена. Войдите снова.')
  }
}
