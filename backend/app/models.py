from sqlalchemy import Column, Integer, String, Float, DateTime
from sqlalchemy.sql import func
from geoalchemy2 import Geometry
from .database import Base

class Unit(Base):
    __tablename__ = "units"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    unit_type = Column(String, default="infantry") # tank, uav, infantry
    status = Column(String, default="active")
    
    # --- YENİ EKLENEN: TAKIM BİLGİSİ ---
    team = Column(String, default="blue") # 'blue' (Dost) veya 'red' (Düşman)
    
    location = Column(Geometry('POINT'))


class Zone(Base):
    __tablename__ = "zones"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, default="Yasak Bölge")
    # Geometry tipi 'POLYGON' olacak
    area = Column(Geometry('POLYGON'))