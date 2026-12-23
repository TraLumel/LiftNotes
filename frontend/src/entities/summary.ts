import type { Workout } from './workouts'

export function formatDate(date: string) {
  return new Date(date + 'T12:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
}

export function formatNumber(value: number) {
  return value.toLocaleString('ru-RU')
}

export function formatWeight(weight: number) {
  return weight === 0 ? 'Свой вес' : formatNumber(weight) + ' кг'
}

export function groupByWeek(records: Workout[]) {
  const groups = new Map<string, Workout[]>()
  const newestFirst = [...records].sort((a, b) => b.date.localeCompare(a.date))
  for (const workout of newestFirst) {
    const monday = new Date(workout.date + 'T12:00:00Z')
    const daysSinceMonday = (monday.getUTCDay() + 6) % 7
    monday.setUTCDate(monday.getUTCDate() - daysSinceMonday)
    const key = monday.toISOString().slice(0, 10)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)?.push(workout)
  }
  return groups
}

export function weekLabel(start: string) {
  const monday = new Date(start + 'T12:00:00Z')
  const sunday = new Date(monday)
  sunday.setUTCDate(monday.getUTCDate() + 6)
  if (monday.getUTCFullYear() !== sunday.getUTCFullYear()) {
    return formatDate(start) + ' ' + monday.getUTCFullYear() + ' – ' + formatDate(sunday.toISOString().slice(0, 10)) + ' ' + sunday.getUTCFullYear()
  }
  const first = monday.getUTCMonth() === sunday.getUTCMonth() ? monday.getUTCDate() : formatDate(start)
  return first + '–' + formatDate(sunday.toISOString().slice(0, 10)) + ' ' + monday.getUTCFullYear()
}

export function exerciseOptions(records: Workout[]) {
  const options = new Map<string, { label: string, name: string, cardio: boolean }>()
  for (const workout of records) {
    for (const exercise of workout.exercises) {
      const cardio = !!exercise.cardio_minutes
      const label = exercise.name + (cardio ? ' (кардио)' : '')
      options.set(label.toLowerCase(), { label, name: exercise.name, cardio })
    }
  }
  return [...options.values()]
}

export function exerciseHistory(records: Workout[], name: string, cardio = false) {
  const rows = []
  for (const workout of records) {
    const exercise = workout.exercises.find(item => item.name.toLowerCase() === name.toLowerCase() && !!item.cardio_minutes === cardio)
    if (exercise && (cardio || exercise.sets.length > 0)) {
      const maxWeight = Math.max(0, ...exercise.sets.map(set => set.weight))
      const bodyweightSets = exercise.sets.filter(set => set.weight === 0)
      const maxReps = Math.max(0, ...bodyweightSets.map(set => set.reps))
      rows.push({ workout, exercise, maxWeight, maxReps })
    }
  }
  return rows.reverse().sort((a, b) => a.workout.date.localeCompare(b.workout.date))
}

export function totalMinutes(records: Workout[]) {
  return records.reduce((sum, item) => sum + item.minutes, 0)
}

export function exerciseNames(records: Workout[]) {
  const names = new Map<string, string>()
  for (const workout of records) {
    for (const exercise of workout.exercises) names.set(exercise.name.toLowerCase(), exercise.name)
  }
  return [...names.values()]
}
