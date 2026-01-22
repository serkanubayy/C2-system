# Python 3.10 kullan
FROM python:3.10-slim

# Çalışma klasörü ayarla
WORKDIR /app

# Sistem kütüphanelerini yükle (PostgreSQL ve GeoAlchemy için gerekli)
RUN apt-get update && apt-get install -y \
    libpq-dev \
    gcc \
    && rm -rf /var/lib/apt/lists/*

# Gereksinimleri kopyala ve yükle
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Kodları kopyala
COPY . .

# Uygulamayı başlat
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]