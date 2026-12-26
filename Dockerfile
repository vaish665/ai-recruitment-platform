# Stage 1: Build React + Vite frontend with same-origin /api base URL
FROM node:20-alpine AS frontend-builder

WORKDIR /frontend

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html vite.config.js tailwind.config.js postcss.config.js ./
COPY public ./public
COPY src ./src

# Same-origin API path: one HTTPS URL serves both React UI and FastAPI /api
ENV VITE_API_BASE_URL=/api
RUN npm run build

# Stage 2: Python 3.12 FastAPI server serving both /api and built SPA static files
FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    ENVIRONMENT=production \
    DEBUG=false \
    STATIC_DIR=/app/static \
    PORT=8080

WORKDIR /app

COPY backend/requirements.txt ./requirements.txt
RUN pip install --upgrade pip && pip install -r requirements.txt

COPY backend/app ./app
COPY --from=frontend-builder /frontend/dist ./static

RUN mkdir -p /app/uploads/resumes

EXPOSE 8080

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8080}"]
