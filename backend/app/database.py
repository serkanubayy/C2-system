from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
import os

# Eğer Docker'daysa 'db', değilse 'localhost' kullan
DB_HOST = os.getenv("DB_HOST", "localhost")
DB_NAME = "c2_db"
DB_USER = "seko"
DB_PASS = "1234"

# PostgreSQL Bağlantı Adresi
SQLALCHEMY_DATABASE_URL = f"postgresql://{DB_USER}:{DB_PASS}@{DB_HOST}/{DB_NAME}"

engine = create_engine(SQLALCHEMY_DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()