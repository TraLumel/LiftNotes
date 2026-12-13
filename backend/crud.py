from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from models import Exercise, Workout, WorkoutSet


def list_workouts(db: Session):
    query = (
        select(Workout)
        .options(selectinload(Workout.exercises).selectinload(Exercise.sets))
        .order_by(Workout.date.desc(), Workout.id.desc())
    )
    return db.scalars(query).all()


def get_record(db: Session, model, record_id: int):
    record = db.get(model, record_id)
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
