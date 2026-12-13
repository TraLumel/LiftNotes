from datetime import date

from sqlalchemy import ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship

from database import Base


class Workout(Base):
    __tablename__ = "workouts"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str]
    date: Mapped[date]
    minutes: Mapped[int]
    note: Mapped[str | None]
    exercises: Mapped[list["Exercise"]] = relationship(
        order_by="Exercise.id", passive_deletes=True, cascade="all, delete-orphan"
    )


class Exercise(Base):
    __tablename__ = "exercises"

    id: Mapped[int] = mapped_column(primary_key=True)
    workout_id: Mapped[int] = mapped_column(ForeignKey("workouts.id", ondelete="CASCADE"))
    name: Mapped[str]
    sets: Mapped[list["WorkoutSet"]] = relationship(
        order_by="WorkoutSet.id", passive_deletes=True, cascade="all, delete-orphan"
    )


class WorkoutSet(Base):
    __tablename__ = "workout_sets"

    id: Mapped[int] = mapped_column(primary_key=True)
    exercise_id: Mapped[int] = mapped_column(ForeignKey("exercises.id", ondelete="CASCADE"))
    weight: Mapped[float]
    reps: Mapped[int]
