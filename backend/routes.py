from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import crud
from assistant import chat_reply
from auth import CurrentUser
from database import get_db
from models import ChatTurn, Exercise, Workout, WorkoutSet
from schemas import ChatOut, ChatRequest
from recommendations import diary_comparison, generate_advice, recent_results
from schemas import AdviceOut, AdviceRequest, ExerciseData, ExerciseOut, SetData, SetOut, WorkoutInput, WorkoutOut

router = APIRouter()


@router.get("/chat", response_model=list[ChatOut], tags=["Чат"])
def history(user: CurrentUser, db: Session = Depends(get_db)):
    return crud.chat_history(db, user.id)


@router.post("/chat", response_model=ChatOut, status_code=201, tags=["Чат"])
def ask(data: ChatRequest, user: CurrentUser, db: Session = Depends(get_db)):
    owner = user.id
    turns = crud.chat_history(db, owner, limit=3)
    workouts = crud.list_workouts(db, owner, limit=12)
    db.close()  # Освобождаем соединение на время генерации ответа.
    answer = diary_comparison(data.question, workouts) or chat_reply(data.question, workouts, turns)
    return crud.save(db, ChatTurn(owner_id=owner, question=data.question, answer=answer))


@router.delete("/chat", status_code=204, tags=["Чат"])
def clear_history(user: CurrentUser, db: Session = Depends(get_db)):
    crud.clear_chat(db, user.id)


@router.post("/recommendations", response_model=AdviceOut, tags=["Рекомендации"])
def recommend(data: AdviceRequest, user: CurrentUser, db: Session = Depends(get_db)):
    results = recent_results(crud.list_workouts(db, user.id), data.exercise, data.cardio)
    if len(results) < 2:
        raise HTTPException(422, "Для сравнения нужны две тренировки с этим упражнением.")
    db.close()
    return generate_advice(results)


@router.get("/workouts", response_model=list[WorkoutOut], tags=["Тренировки"])
def list_workouts(user: CurrentUser, db: Session = Depends(get_db)):
    return crud.list_workouts(db, user.id)


@router.post("/workouts", response_model=WorkoutOut, status_code=201, tags=["Тренировки"])
def create_workout(data: WorkoutInput, user: CurrentUser, db: Session = Depends(get_db)):
    return crud.save_workout(db, Workout(owner_id=user.id), data)


@router.get("/workouts/{workout_id}", response_model=WorkoutOut, tags=["Тренировки"])
def get_workout(workout_id: int, user: CurrentUser, db: Session = Depends(get_db)):
    return crud.get_record(db, Workout, workout_id, user.id)


@router.put("/workouts/{workout_id}", response_model=WorkoutOut, tags=["Тренировки"])
def update_workout(workout_id: int, data: WorkoutInput, user: CurrentUser, db: Session = Depends(get_db)):
    workout = crud.get_record(db, Workout, workout_id, user.id)
    return crud.save_workout(db, workout, data)


@router.delete("/workouts/{workout_id}", status_code=204, tags=["Тренировки"])
def delete_workout(workout_id: int, user: CurrentUser, db: Session = Depends(get_db)):
    workout = crud.get_record(db, Workout, workout_id, user.id)
    crud.delete(db, workout)


def check_cardio_time(workout: Workout, data: ExerciseData, skip_id: int | None = None):
    minutes = sum(e.cardio_minutes or 0 for e in workout.exercises if e.id != skip_id)
    if minutes + (data.cardio_minutes or 0) > workout.minutes:
        raise HTTPException(422, "Кардио дольше всей тренировки.")


@router.post("/workouts/{workout_id}/exercises", response_model=ExerciseOut,
             status_code=201, tags=["Упражнения"])
def create_exercise(workout_id: int, data: ExerciseData, user: CurrentUser, db: Session = Depends(get_db)):
    workout = crud.get_record(db, Workout, workout_id, user.id)
    check_cardio_time(workout, data)
    exercise = Exercise(workout_id=workout_id, **data.model_dump())
    return crud.save(db, exercise)


@router.get("/exercises/{exercise_id}", response_model=ExerciseOut, tags=["Упражнения"])
def get_exercise(exercise_id: int, user: CurrentUser, db: Session = Depends(get_db)):
    return crud.get_record(db, Exercise, exercise_id, user.id)


@router.put("/exercises/{exercise_id}", response_model=ExerciseOut, tags=["Упражнения"])
def update_exercise(exercise_id: int, data: ExerciseData, user: CurrentUser, db: Session = Depends(get_db)):
    exercise = crud.get_record(db, Exercise, exercise_id, user.id)
    workout = crud.get_record(db, Workout, exercise.workout_id, user.id)
    if data.cardio_minutes and exercise.sets:
        raise HTTPException(422, "Сначала удалите силовые подходы.")
    check_cardio_time(workout, data, exercise.id)
    exercise.name = data.name
    exercise.cardio_minutes = data.cardio_minutes
    exercise.distance_km = data.distance_km
    return crud.save(db, exercise)


@router.delete("/exercises/{exercise_id}", status_code=204, tags=["Упражнения"])
def delete_exercise(exercise_id: int, user: CurrentUser, db: Session = Depends(get_db)):
    exercise = crud.get_record(db, Exercise, exercise_id, user.id)
    crud.delete(db, exercise)


@router.post("/exercises/{exercise_id}/sets", response_model=SetOut,
             status_code=201, tags=["Подходы"])
def create_set(exercise_id: int, data: SetData, user: CurrentUser, db: Session = Depends(get_db)):
    exercise = crud.get_record(db, Exercise, exercise_id, user.id)
    if exercise.cardio_minutes:
        raise HTTPException(422, "К кардио нельзя добавить силовой подход.")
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
