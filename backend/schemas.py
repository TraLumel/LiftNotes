from datetime import date

from pydantic import BaseModel, ConfigDict, Field, SecretStr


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


class SetData(Schema):
    weight: float = Field(ge=0, strict=True, allow_inf_nan=False)
    reps: int = Field(gt=0, le=10000, strict=True)


class ExerciseData(Schema):
    name: str = Field(min_length=1, max_length=100)


class WorkoutData(Schema):
    title: str = Field(min_length=1, max_length=100)
    date: date
    minutes: int = Field(gt=0, le=1440, strict=True)
    note: str | None = Field(default=None, max_length=1000)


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
