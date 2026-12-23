from fastapi import HTTPException
from sqlalchemy import delete as sql_delete, select
from sqlalchemy.orm import Session, selectinload

from models import ChatTurn, Exercise, Workout, WorkoutSet
from schemas import WorkoutInput


def chat_history(db: Session, owner_id: str, limit=30):
    query = select(ChatTurn).where(ChatTurn.owner_id == owner_id).order_by(ChatTurn.id.desc())
    return db.scalars(query.limit(limit)).all()[::-1]


def clear_chat(db: Session, owner_id: str):
    db.execute(sql_delete(ChatTurn).where(ChatTurn.owner_id == owner_id))
    db.commit()


def list_workouts(db: Session, owner_id: str, limit=None):
    query = (
        select(Workout)
        .where(Workout.owner_id == owner_id)
        .options(selectinload(Workout.exercises).selectinload(Exercise.sets))
        .order_by(Workout.date.desc(), Workout.id.desc())
        .limit(limit)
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


def save_workout(db: Session, workout: Workout, data: WorkoutInput):
    if data.exercises is None and sum(e.cardio_minutes or 0 for e in workout.exercises) > data.minutes:
        raise HTTPException(422, "Кардио дольше всей тренировки.")
    workout.title = data.title
    workout.date = data.date
    workout.minutes = data.minutes
    workout.note = data.note
    if data.exercises is not None:
        exercises = []
        for item in data.exercises:
            sets = [WorkoutSet(weight=s.weight, reps=s.reps) for s in item.sets]
            exercises.append(Exercise(**item.model_dump(exclude={"sets"}), sets=sets))
        workout.exercises = exercises
    return save(db, workout)


def save(db: Session, record):
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def delete(db: Session, record):
    db.delete(record)
    db.commit()
