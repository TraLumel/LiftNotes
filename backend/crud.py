from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from models import Exercise, Workout, WorkoutSet


def list_workouts(db: Session, owner_id: str):
    query = (
        select(Workout)
        .where(Workout.owner_id == owner_id)
        .options(selectinload(Workout.exercises).selectinload(Exercise.sets))
        .order_by(Workout.date.desc(), Workout.id.desc())
    )
    return db.scalars(query).all()


def get_record(db: Session, model, record_id: int, owner_id: str):
    query = select(model).where(model.id == record_id)
    if model is WorkoutSet:
        query = query.join(Exercise, WorkoutSet.exercise_id == Exercise.id)
    if model is Exercise or model is WorkoutSet:
        query = query.join(Workout, Exercise.workout_id == Workout.id)

    record = db.scalar(query.where(Workout.owner_id == owner_id))
    if record is None:
        messages = {
            Workout: "Тренировка не найдена",
            Exercise: "Упражнение не найдено",
            WorkoutSet: "Подход не найден",
        }
        raise HTTPException(status_code=404, detail=messages[model])
    return record


def save(db: Session, record):
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def delete(db: Session, record):
    db.delete(record)
    db.commit()
