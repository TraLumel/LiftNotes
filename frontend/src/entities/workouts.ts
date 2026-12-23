export interface WorkoutSet {
  weight: number
  reps: number
}

export interface Exercise {
  name: string
  cardio_minutes?: number | null
  distance_km?: number | null
  sets: WorkoutSet[]
}

export interface WorkoutInput {
  date: string
  title: string
  minutes: number
  exercises: Exercise[]
  note: string | null
}

export interface Workout extends WorkoutInput {
  id: number
}
