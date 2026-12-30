# Stage 1: Build React app (Vite)
FROM node:20-alpine AS react-builder
WORKDIR /app/react-app
COPY react-app/package.json ./
RUN npm install --no-audit --no-fund
COPY react-app/ ./
RUN npm run build

# Stage 2: Serve React + HTML/CSS/JS + Python API on $PORT
FROM python:3.12-slim
WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    HOST=0.0.0.0 \
    PORT=6100

COPY backend/ ./backend/
COPY frontend/ ./frontend/
COPY --from=react-builder /app/react-app/dist ./react-dist/

EXPOSE 6100

CMD ["python", "backend/app.py"]
