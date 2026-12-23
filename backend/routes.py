from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

import crud
from auth import CurrentUser
from database import get_db
from models import Exercise, Workout, WorkoutSet
from schemas import ExerciseData, ExerciseOut, SetData, SetOut, WorkoutData, WorkoutOut

router = APIRouter()


@router.get("/workouts", response_model=list[WorkoutOut], tags=["Тренировки"])
def list_workouts(user: CurrentUser, db: Session = Depends(get_db)):
    return crud.list_workouts(db, user.id)


@router.post("/workouts", response_model=WorkoutOut, status_code=201, tags=["Тренировки"])
def create_workout(data: WorkoutData, user: CurrentUser, db: Session = Depends(get_db)):
    workout = Workout(owner_id=user.id, **data.model_dump())
    return crud.save(db, workout)


@router.get("/workouts/{workout_id}", response_model=WorkoutOut, tags=["Тренировки"])
def get_workout(workout_id: int, user: CurrentUser, db: Session = Depends(get_db)):
    return crud.get_record(db, Workout, workout_id, user.id)


@router.put("/workouts/{workout_id}", response_model=WorkoutOut, tags=["Тренировки"])
def update_workout(workout_id: int, data: WorkoutData, user: CurrentUser, db: Session = Depends(get_db)):
    workout = crud.get_record(db, Workout, workout_id, user.id)
    workout.title = data.title
    workout.date = data.date
    workout.minutes = data.minutes
    workout.note = data.note
    return crud.save(db, workout)


@router.delete("/workouts/{workout_id}", status_code=204, tags=["Тренировки"])
def delete_workout(workout_id: int, user: CurrentUser, db: Session = Depends(get_db)):
    workout = crud.get_record(db, Workout, workout_id, user.id)
    crud.delete(db, workout)


@router.post("/workouts/{workout_id}/exercises", response_model=ExerciseOut,
             status_code=201, tags=["Упражнения"])
def create_exercise(workout_id: int, data: ExerciseData, user: CurrentUser, db: Session = Depends(get_db)):
    crud.get_record(db, Workout, workout_id, user.id)
    exercise = Exercise(workout_id=workout_id, name=data.name)
    return crud.save(db, exercise)


@router.get("/exercises/{exercise_id}", response_model=ExerciseOut, tags=["Упражнения"])
def get_exercise(exercise_id: int, user: CurrentUser, db: Session = Depends(get_db)):
    return crud.get_record(db, Exercise, exercise_id, user.id)


@router.put("/exercises/{exercise_id}", response_model=ExerciseOut, tags=["Упражнения"])
def update_exercise(exercise_id: int, data: ExerciseData, user: CurrentUser, db: Session = Depends(get_db)):
    exercise = crud.get_record(db, Exercise, exercise_id, user.id)
    exercise.name = data.name
    return crud.save(db, exercise)


@router.delete("/exercises/{exercise_id}", status_code=204, tags=["Упражнения"])
def delete_exercise(exercise_id: int, user: CurrentUser, db: Session = Depends(get_db)):
    exercise = crud.get_record(db, Exercise, exercise_id, user.id)
    crud.delete(db, exercise)


@router.post("/exercises/{exercise_id}/sets", response_model=SetOut,
             status_code=201, tags=["Подходы"])
def create_set(exercise_id: int, data: SetData, user: CurrentUser, db: Session = Depends(get_db)):
    crud.get_record(db, Exercise, exercise_id, user.id)
    entry = WorkoutSet(exercise_id=exercise_id, weight=data.weight, reps=data.reps)
    return crud.save(db, entry)


@router.get("/sets/{set_id}", response_model=SetOut, tags=["Подходы"])
def get_set(set_id: int, user: CurrentUser, db: Session = Depends(get_db)):
    return crud.get_record(db, WorkoutSet, set_id, user.id)


@router.put("/sets/{set_id}", response_model=SetOut, tags=["Подходы"])
def update_set(set_id: int, data: SetData, user: CurrentUser, db: Session = Depends(get_db)):
    entry = crud.get_record(db, WorkoutSet, set_id, user.id)
    entry.weight = data.weight
    entry.reps = data.reps
    return crud.save(db, entry)


@router.delete("/sets/{set_id}", status_code=204, tags=["Подходы"])
def delete_set(set_id: int, user: CurrentUser, db: Session = Depends(get_db)):
    entry = crud.get_record(db, WorkoutSet, set_id, user.id)
    crud.delete(db, entry)
