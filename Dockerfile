FROM node:24-slim AS web
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html tsconfig.json vite.config.ts ./
COPY public ./public
COPY src ./src
COPY tests ./tests
RUN npm run build

FROM python:3.13-slim AS base
RUN apt-get update \
    && apt-get install -y --no-install-recommends ngspice \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY api/requirements.txt api/
RUN pip install --no-cache-dir -r api/requirements.txt
COPY api ./api
# The error codes, which the pages and the server share.
COPY src/core/errors.json src/core/

# Runs pytest with ngspice: docker compose run --rm --build test
FROM base AS test
RUN pip install --no-cache-dir -r api/requirements-dev.txt
COPY pytest.ini ./
COPY tests ./tests
COPY src/labs ./src/labs
COPY src/core ./src/core
CMD ["pytest", "-p", "no:cacheprovider"]

# Keep this stage last: it is the one built by default.
FROM base AS runtime
COPY --from=web /app/dist ./dist
# The database is in /data. A fixed user id keeps a volume readable after a rebuild.
RUN useradd --system --uid 999 --user-group app \
    && install -d -o app -g app -m 700 /data
USER app
ENV PORT=8000
EXPOSE 8000
CMD ["sh", "-c", "exec uvicorn api.main:app --host 0.0.0.0 --port \"$PORT\" --no-proxy-headers --ws-max-size 65536"]
