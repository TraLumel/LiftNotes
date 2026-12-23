from datetime import date

from pydantic import BaseModel, ConfigDict, Field, SecretStr, field_validator, model_validator


class Credentials(BaseModel):
    model_config = ConfigDict(extra="forbid")

    username: str = Field(min_length=3, max_length=32, pattern=r"^[a-zA-Z0-9_]+$")
    password: SecretStr = Field(min_length=8, max_length=128)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    username: str


class TokenOut(BaseModel):
    access_token: str
    expires_in: int
    token_type: str = "bearer"


class Schema(BaseModel):
    model_config = ConfigDict(from_attributes=True, str_strip_whitespace=True, extra="forbid")


class AdviceRequest(Schema):
    exercise: str = Field(min_length=1, max_length=100)
    cardio: bool = False


class AdviceOut(Schema):
    summary: str
    target: str
    reason: str
    advice: str | None


class ChatRequest(Schema):
    question: str = Field(min_length=1, max_length=800, pattern=r"^[^\x00]+$")


class ChatOut(ChatRequest):
    id: int
    answer: str


class SetData(Schema):
    weight: float = Field(ge=0, strict=True, allow_inf_nan=False)
    reps: int = Field(gt=0, le=10000, strict=True)


class ExerciseData(Schema):
    name: str = Field(min_length=1, max_length=100)
    cardio_minutes: int | None = Field(default=None, gt=0, le=1440, strict=True)
    distance_km: float | None = Field(default=None, ge=0.001, le=10000, allow_inf_nan=False, strict=True)

    @model_validator(mode="after")
    def check_distance(self):
        if self.distance_km is not None and self.cardio_minutes is None:
            raise ValueError("Для дистанции нужно указать длительность кардио")
        return self


class WorkoutData(Schema):
    title: str = Field(min_length=1, max_length=100)
    date: date
    minutes: int = Field(gt=0, le=1440, strict=True)
    note: str | None = Field(default=None, max_length=1000)


class ExerciseInput(ExerciseData):
    sets: list[SetData] = Field(default_factory=list)

    @model_validator(mode="after")
    def check_type(self):
        if self.cardio_minutes is not None and self.sets:
            raise ValueError("У кардио нет силовых подходов")
        if self.cardio_minutes is None and not self.sets:
            raise ValueError("Добавьте хотя бы один подход")
        return self


class WorkoutInput(WorkoutData):
    # В Swagger упражнения можно добавлять отдельно после создания тренировки.
    exercises: list[ExerciseInput] | None = Field(default=None, min_length=1)

    @field_validator("exercises")
    @classmethod
    def unique_names(cls, exercises):
        if exercises:
            names = [item.name.lower() for item in exercises]
            if len(names) != len(set(names)):
                raise ValueError("Упражнения не должны повторяться")
        return exercises

    @model_validator(mode="after")
    def check_duration(self):
        if self.exercises and sum(item.cardio_minutes or 0 for item in self.exercises) > self.minutes:
            raise ValueError("Кардио дольше всей тренировки")
        return self


class SetOut(SetData):
    id: int
    exercise_id: int


class ExerciseOut(ExerciseData):
    id: int
    workout_id: int
    sets: list[SetOut]


class WorkoutOut(WorkoutData):
    id: int
    exercises: list[ExerciseOut]
