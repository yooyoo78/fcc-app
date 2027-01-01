# syntax=docker/dockerfile:1

FROM python:3.14.10-slim-bookworm AS builder

COPY --from=ghcr.io/astral-sh/uv:0.13.9 /uv /uvx /bin/

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON_DOWNLOADS=never

RUN apt-get update \
    && apt-get install -y --no-install-recommends git \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install dependencies first for better layer caching
RUN --mount=type=cache,target=/root/.cache/uv \
    --mount=type=bind,source=uv.lock,target=uv.lock \
    --mount=type=bind,source=pyproject.toml,target=pyproject.toml \
    uv sync --frozen --no-install-project --no-dev

# Copy project source and install package (pretend version for hatch-vcs without .git)
ARG APP_VERSION=0.1.0
ENV SETUPTOOLS_SCM_PRETEND_VERSION_FOR_FREE_CLAUDE_CODE=${APP_VERSION} \
    SETUPTOOLS_SCM_PRETEND_VERSION=${APP_VERSION} \
    VCS_VERSIONING_PRETEND_VERSION=${APP_VERSION}

COPY pyproject.toml uv.lock README.md LICENSE ./
COPY scripts ./scripts
COPY src ./src

RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --frozen --no-dev --no-editable


FROM python:3.14.10-slim-bookworm AS runtime

ENV HOME=/data \
    HOST=0.0.0.0 \
    PORT=8082 \
    FCC_OPEN_BROWSER=false \
    PYTHONUNBUFFERED=1 \
    PATH="/app/.venv/bin:$PATH"

WORKDIR /app

COPY --from=builder /app/.venv /app/.venv

RUN mkdir -p /data/.fcc

VOLUME ["/data/.fcc"]

EXPOSE 8082

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD python -c 'import os, urllib.request; port = os.environ.get("PORT", "8082"); urllib.request.urlopen(f"http://127.0.0.1:{port}/health", timeout=3)' || exit 1

CMD ["fcc-server"]
