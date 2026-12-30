# Stage 1: Build React + Three.js 3D Open-World Game
FROM node:20-alpine AS react-builder
WORKDIR /app/react-app
COPY react-app/package.json ./
RUN npm install --no-audit --no-fund
COPY react-app/ ./
RUN npm run build

# Stage 2: Serve built game + Python API on $PORT
FROM python:3.12-slim
WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    HOST=0.0.0.0 \
    PORT=6100

COPY backend/ ./backend/
COPY --from=react-builder /app/react-app/dist ./react-dist/

EXPOSE 6100

CMD ["python", "backend/app.py"]
