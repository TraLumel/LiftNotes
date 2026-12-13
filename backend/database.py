from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session

from config import database_url

engine = create_engine(database_url)


class Base(DeclarativeBase):
    pass


def get_db():
    with Session(engine) as db:
        yield db
