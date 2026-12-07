# TripWise AI backend image (FastAPI + Uvicorn).
# Build:  docker build -t tripwise-api ./backend
# Run:    docker run --env-file backend/.env -p 8000:8000 tripwise-api
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PORT=8000

WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt

COPY . .
# Never run as root inside the container.
RUN useradd --create-home --uid 10001 appuser && chown -R appuser /app
USER appuser

EXPOSE 8000
# Apply database migrations, then start one Uvicorn process.
# (The per-user rate limiter lives in memory, so keep one process per container.)
CMD ["sh", "-c", "alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port ${PORT} --proxy-headers --forwarded-allow-ips='*'"]
