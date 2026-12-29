FROM python:3.11-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    libsndfile1 \
    && rm -rf /var/lib/apt/lists/*

RUN useradd --create-home --shell /bin/bash appuser
WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app.py .
USER appuser

EXPOSE 8001
ENV ASR_MODEL_ID=tarteel-ai/whisper-base-ar-quran
ENV ENABLE_MUAALEM=false

CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8001"]
