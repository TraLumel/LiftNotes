from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import inspect, text

from auth import router as auth_router
from database import Base, engine
from routes import router


@asynccontextmanager
async def lifespan(app: FastAPI):
    with engine.begin() as connection:
        Base.metadata.create_all(connection)
        # В дневниках из лабораторной №2 ещё нет владельца.
        columns = inspect(connection).get_columns("workouts")
        if not any(column["name"] == "owner_id" for column in columns):
            connection.execute(text("ALTER TABLE workouts ADD COLUMN owner_id VARCHAR REFERENCES users(id)"))
        connection.execute(text("ALTER TABLE exercises ADD COLUMN IF NOT EXISTS cardio_minutes INTEGER"))
        connection.execute(text("ALTER TABLE exercises ADD COLUMN IF NOT EXISTS distance_km DOUBLE PRECISION"))
    yield
    engine.dispose()


app = FastAPI(title="LiftNotes", lifespan=lifespan)
app.include_router(auth_router)
app.include_router(router)


@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, error: RequestValidationError):
    if request.url.path.startswith("/auth/"):
        return JSONResponse(status_code=422, content={"detail": "Проверьте формат логина и длину пароля"})
    return await request_validation_exception_handler(request, error)
