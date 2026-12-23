import hashlib
import secrets
import time
from typing import Annotated

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from config import access_seconds, jwt_secret, refresh_seconds
from database import get_db
from models import LoginSession, User
from schemas import Credentials, TokenOut, UserOut


def check_origin(request: Request):
    if request.method == "POST" and request.headers.get("sec-fetch-site") in ("same-site", "cross-site"):
        raise HTTPException(403, "Запрос с другого сайта запрещён")


router = APIRouter(prefix="/auth", tags=["Аккаунт"], dependencies=[Depends(check_origin)])
passwords = PasswordHasher()
bearer = HTTPBearer(auto_error=False)
cookie_name = "liftnotes_refresh"


def unauthorized():
    return HTTPException(401, "Необходимо войти в аккаунт", headers={"WWW-Authenticate": "Bearer"})


def access_token(session: LoginSession, response: Response):
    now = int(time.time())
    expires = min(now + access_seconds, session.expires_at)
    payload = {"sub": session.user_id, "sid": session.id, "iat": now, "exp": expires, "jti": secrets.token_hex(16)}
    response.headers["Cache-Control"] = "no-store"
    return TokenOut(access_token=jwt.encode(payload, jwt_secret, algorithm="HS256"), expires_in=expires - now)


def current_user(token: HTTPAuthorizationCredentials | None = Depends(bearer), db: Session = Depends(get_db)):
    if token is None:
        raise unauthorized()
    try:
        payload = jwt.decode(token.credentials, jwt_secret, algorithms=["HS256"],
                             options={"require": ["sub", "sid", "exp", "iat"]})
    except jwt.InvalidTokenError:
        raise unauthorized()

    session = db.get(LoginSession, payload["sid"])
    if not session or session.user_id != payload["sub"] or session.expires_at <= time.time():
        raise unauthorized()
    return db.get(User, session.user_id)


CurrentUser = Annotated[User, Depends(current_user)]


def token_hash(value: str):
    return hashlib.sha256(value.encode()).hexdigest()


@router.post("/register", response_model=UserOut, status_code=201)
def register(data: Credentials, db: Session = Depends(get_db)):
    user = User(username=data.username.lower(), password_hash=passwords.hash(data.password.get_secret_value()))
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Этот логин уже занят")
    return user


@router.post("/login", response_model=TokenOut)
def login(data: Credentials, request: Request, response: Response, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.username == data.username.lower()))
    if user is None:
        raise HTTPException(401, "Неверный логин или пароль")
    try:
        passwords.verify(user.password_hash, data.password.get_secret_value())
    except VerifyMismatchError:
        raise HTTPException(401, "Неверный логин или пароль")

    previous = request.cookies.get(cookie_name)
    if previous:
        db.execute(delete(LoginSession).where(LoginSession.refresh_hash == token_hash(previous)))
    db.execute(delete(LoginSession).where(LoginSession.expires_at <= int(time.time())))
    refresh = secrets.token_urlsafe(32)
    session = LoginSession(user_id=user.id, refresh_hash=token_hash(refresh),
                           expires_at=int(time.time()) + refresh_seconds)
    db.add(session)
    db.commit()
    response.set_cookie(cookie_name, refresh, max_age=refresh_seconds, path="/auth",
                        httponly=True, samesite="strict", secure=request.url.scheme == "https")
    return access_token(session, response)


@router.post("/refresh", response_model=TokenOut)
def refresh(request: Request, response: Response, db: Session = Depends(get_db)):
    value = request.cookies.get(cookie_name)
    if not value:
        raise unauthorized()
    session = db.scalar(select(LoginSession).where(LoginSession.refresh_hash == token_hash(value)))
    if not session or session.expires_at <= time.time():
        raise unauthorized()
    return access_token(session, response)


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser):
    return user


@router.post("/logout", status_code=204)
def logout(request: Request, response: Response, db: Session = Depends(get_db)):
    value = request.cookies.get(cookie_name)
    if value:
        db.execute(delete(LoginSession).where(LoginSession.refresh_hash == token_hash(value)))
        db.commit()
    response.delete_cookie(cookie_name, path="/auth", httponly=True, samesite="strict")
