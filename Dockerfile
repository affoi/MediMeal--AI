# MediMeal-AI — single container: FastAPI serves API + SPA from backend/static
# Compatible with Cloud Run and App Engine Flexible (custom runtime)

FROM node:20-slim AS frontend-builder
WORKDIR /app
RUN mkdir -p /app/backend/static
COPY frontend/package*.json ./frontend/
WORKDIR /app/frontend
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.11-slim
WORKDIR /app

RUN apt-get update && apt-get install -y \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt gunicorn

COPY backend/ ./backend/
COPY --from=frontend-builder /app/backend/static ./backend/static

ENV PORT=8080
ENV ENV=production

EXPOSE 8080

SHELL ["/bin/sh", "-c"]
CMD exec gunicorn backend.main:app \
    --workers "${WORKERS:-2}" \
    --worker-class uvicorn.workers.UvicornWorker \
    --bind "0.0.0.0:${PORT:-8080}" \
    --timeout "${GUNICORN_TIMEOUT:-120}" \
    --graceful-timeout "${GUNICORN_GRACEFUL_TIMEOUT:-30}" \
    --access-logfile - \
    --error-logfile -
