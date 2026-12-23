import os
import secrets

from sqlalchemy import URL

database_url = URL.create(
    "postgresql+psycopg",
    username=os.environ["POSTGRES_USER"],
    password=os.environ["POSTGRES_PASSWORD"],
    host=os.environ["DB_HOST"],
    port=int(os.environ["DB_PORT"]),
    database=os.environ["POSTGRES_DB"],
)

jwt_secret = os.getenv("JWT_SECRET") or secrets.token_hex(32)
if len(jwt_secret.encode()) < 32:
    raise ValueError("JWT_SECRET должен содержать хотя бы 32 байта")

access_seconds = 15 * 60
refresh_seconds = 7 * 24 * 60 * 60

ollama_url = os.getenv("OLLAMA_URL", "http://127.0.0.1:11434").rstrip("/")
ollama_model = os.getenv("OLLAMA_MODEL", "qwen3:4b")
