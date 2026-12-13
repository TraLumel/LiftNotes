from contextlib import asynccontextmanager

from fastapi import FastAPI

from database import Base, engine
from routes import router


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(engine)
    yield
    engine.dispose()


app = FastAPI(title="LiftNotes", lifespan=lifespan)
app.include_router(router)
