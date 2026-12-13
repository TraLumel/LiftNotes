import { useOutletContext } from 'react-router-dom'
import { workouts, type Workout } from './workouts'

interface Diary {
  workouts: Workout[]
  save: (records: Workout[]) => boolean
}

export function useDiary() {
  return useOutletContext<Diary>()
}

export const storageKey = 'liftnotes.diary'

export function readDiary(): Workout[] {
  const saved = localStorage.getItem(storageKey)
  if (saved === null) return workouts

  const records = JSON.parse(saved)
  if (!Array.isArray(records) || !records.every(isWorkout)) {
    throw new Error('Неверный формат дневника')
  }
  return records
}

function isWorkout(item: Workout) {
  return typeof item.id === 'string' && typeof item.title === 'string'
    && typeof item.date === 'string' && Number.isFinite(Date.parse(item.date + 'T12:00:00Z'))
    && Number.isInteger(item.minutes) && (item.note == null || typeof item.note === 'string')
    && Array.isArray(item.exercises) && item.exercises.length > 0 && item.exercises.every(exercise =>
      typeof exercise.name === 'string' && Array.isArray(exercise.sets) && exercise.sets.length > 0
      && exercise.sets.every(set => Number.isFinite(set.weight) && Number.isInteger(set.reps))
    )
}
