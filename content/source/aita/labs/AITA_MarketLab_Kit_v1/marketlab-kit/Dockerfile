# One image for MarketLab and the Risk Gate, built locally from source (ADR 0033).
# Dependencies install from uv.lock, which pins every package by hash.
FROM python:3.12.9-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_PROJECT_ENVIRONMENT=/opt/venv \
    PATH="/opt/venv/bin:$PATH"

RUN pip install --no-cache-dir uv==0.12.5

WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project
COPY src ./src
RUN uv sync --frozen --no-dev --no-editable
COPY scenarios ./scenarios
COPY config ./config

RUN useradd --create-home --uid 10001 lab && mkdir -p /data /secrets && chown lab /data /secrets
USER lab
