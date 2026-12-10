FROM ghcr.io/astral-sh/uv:python3.12-bookworm-slim
WORKDIR /app
ENV UV_HTTP_TIMEOUT=120
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev
COPY rag_lab ./rag_lab
ENV PATH="/app/.venv/bin:$PATH" PYTHONUNBUFFERED=1
