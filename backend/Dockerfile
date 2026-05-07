# ── Backend Dockerfile ────────────────────────────────────────
FROM python:3.11-slim

# System deps
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc g++ && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Python deps first (layer cache)
COPY backend/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

# Copy model artifacts
COPY model/artifacts ./model/artifacts

# Copy backend source
COPY backend/main.py ./backend/main.py

# Expose port
EXPOSE 8000

# Set artifacts env var so path resolves correctly inside container
ENV ARTIFACTS_PATH=/app/model/artifacts

# Run FastAPI with uvicorn
CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]
