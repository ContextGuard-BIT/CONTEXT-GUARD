FROM python:3.12-slim

WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr tesseract-ocr-eng \
    && rm -rf /var/lib/apt/lists/*

COPY backend/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt 'psycopg2-binary>=2.9,<3'
COPY backend/ ./backend/
COPY ml_nlp/ ./ml_nlp/
COPY data_retrieval/ ./data_retrieval/
RUN for file in ml_nlp/requirements.txt data_retrieval/requirements.txt; do \
      if [ -f "$file" ]; then pip install --no-cache-dir -r "$file" || exit 1; fi; \
    done

RUN mkdir -p /data && chown 10001 /data
ENV DATABASE_URL=sqlite:////data/contextguard.sqlite3
USER 10001
EXPOSE 8000
CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]
