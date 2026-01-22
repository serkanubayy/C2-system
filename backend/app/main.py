from fastapi import FastAPI, Depends, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import func, or_
from pydantic import BaseModel
from typing import List
from geoalchemy2.shape import from_shape, to_shape
from shapely.geometry import shape, mapping
import json

# Yerel modüller
from . import models, database

# Veritabanını oluştur
models.Base.metadata.create_all(bind=database.engine)

app = FastAPI(title="Seko C2 System")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- TELSİZ ODASI ---
class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        self.active_connections.remove(websocket)

    async def broadcast(self, message: dict):
        for connection in self.active_connections:
            await connection.send_json(message)

manager = ConnectionManager()

# --- MODELLER ---
class UnitMove(BaseModel):
    lat: float
    lon: float

class StatusUpdate(BaseModel):
    status: str

class ZoneCreate(BaseModel):
    name: str
    geometry: dict 

# --- ENDPOINTS ---

@app.get("/")
def read_root():
    return {"message": "Seko C2: Sistem Aktif!"}

@app.websocket("/ws/{client_id}")
async def websocket_endpoint(websocket: WebSocket, client_id: int):
    await manager.connect(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)

@app.get("/units/")
def get_units(db: Session = Depends(database.get_db)):
    results = db.query(
        models.Unit.id, models.Unit.name, models.Unit.unit_type, 
        models.Unit.status, models.Unit.team,
        func.ST_X(models.Unit.location).label('lon'),
        func.ST_Y(models.Unit.location).label('lat')
    ).all()
    
    return [{
        "id": u.id, "name": u.name, "type": u.unit_type, 
        "status": u.status, "team": u.team, "position": [u.lat, u.lon]
    } for u in results]

# --- KRİTİK GÜNCELLEME: HAREKET + SAVAŞ ALGORİTMASI ---
@app.put("/units/{unit_id}/move")
async def update_unit_position(unit_id: int, move: UnitMove, db: Session = Depends(database.get_db)):
    unit = db.query(models.Unit).filter(models.Unit.id == unit_id).first()
    if not unit:
        return {"error": "Asker yok!"}
    
    # 1. Konumu Güncelle
    new_wkt = f'POINT({move.lon} {move.lat})'
    unit.location = new_wkt
    db.commit()
    
    # 2. Hareketi Bildir
    await manager.broadcast({
        "event": "move", "unit_id": unit.id, "new_pos": [move.lat, move.lon]
    })

    # 3. GEOFENCE (Sınır İhlali) KONTROLÜ
    point_geom = func.ST_SetSRID(func.ST_MakePoint(move.lon, move.lat), 4326)
    breach_zone = db.query(models.Zone).filter(func.ST_Intersects(models.Zone.area, point_geom)).first()

    if breach_zone:
        await manager.broadcast({
            "event": "breach", "unit_id": unit.id, "unit_name": unit.name, "zone_name": breach_zone.name
        })

    # 4. YENİ: OTOMATİK SAVAŞ (PROXIMITY COMBAT)
    # Kendisi hariç, Farklı Takımdan, 0.005 derece (~500m) yakınındaki birlikleri bul
    enemies_nearby = db.query(models.Unit).filter(
        models.Unit.id != unit.id,           # Kendisi değil
        models.Unit.team != unit.team,       # Düşman takımı
        func.ST_DWithin(models.Unit.location, unit.location, 0.005) # ~500m yarıçap
    ).all()

    if enemies_nearby:
        # Eğer henüz savaşta değilse savaşa sok
        if unit.status != 'combat':
            unit.status = 'combat'
            db.commit()
            # Telsizden Durum Değişikliği
            await manager.broadcast({"event": "status_change", "unit_id": unit.id, "new_status": "combat"})
        
        # Tespit edilen düşmanları da savaşa sok
        for enemy in enemies_nearby:
            if enemy.status != 'combat':
                enemy.status = 'combat'
                db.commit()
                await manager.broadcast({"event": "status_change", "unit_id": enemy.id, "new_status": "combat"})
            
            # 5. SICAK TEMAS ALARMI!
            await manager.broadcast({
                "event": "breach", # Alert sistemini kullanıyoruz (Kırmızı Log için)
                "unit_name": "SICAK TEMAS",
                "zone_name": f"{unit.name} vs {enemy.name}"
            })

    return {"message": "Hareket ve Tarama Tamam."}

@app.put("/units/{unit_id}/status")
async def update_unit_status(unit_id: int, status_update: StatusUpdate, db: Session = Depends(database.get_db)):
    unit = db.query(models.Unit).filter(models.Unit.id == unit_id).first()
    if not unit: return {"error": "Asker yok!"}
    unit.status = status_update.status
    db.commit()
    await manager.broadcast({"event": "status_change", "unit_id": unit.id, "new_status": unit.status})
    return {"message": "Durum güncellendi."}

@app.post("/zones/")
def create_zone(zone: ZoneCreate, db: Session = Depends(database.get_db)):
    polygon_shape = shape(zone.geometry)
    wkt_element = from_shape(polygon_shape, srid=4326)
    new_zone = models.Zone(name=zone.name, area=wkt_element)
    db.add(new_zone)
    db.commit()
    db.refresh(new_zone)
    return {"status": "Bölge Kaydedildi", "id": new_zone.id}

@app.get("/zones/")
def get_zones(db: Session = Depends(database.get_db)):
    zones = db.query(models.Zone).all()
    results = []
    for z in zones:
        shp = to_shape(z.area)
        results.append({"id": z.id, "name": z.name, "geometry": mapping(shp)})
    return results

@app.post("/test-create-unit/")
def test_create_unit(name: str, unit_type: str, team: str, lat: float, lon: float, db: Session = Depends(database.get_db)):
    wkt = f'POINT({lon} {lat})'
    new_unit = models.Unit(name=name, unit_type=unit_type, team=team, location=wkt, status="active")
    db.add(new_unit)
    db.commit()
    return {"status": f"{team.upper()} Takım {unit_type} Eklendi", "id": new_unit.id}

# --- YENİ EKLENEN: BİRLİK SİLME ---
@app.delete("/units/{unit_id}")
async def delete_unit(unit_id: int, db: Session = Depends(database.get_db)):
    unit = db.query(models.Unit).filter(models.Unit.id == unit_id).first()
    if not unit:
        return {"error": "Birlik bulunamadı"}
    
    db.delete(unit)
    db.commit()
    
    # Herkese haber ver: Bu birliği haritadan silsinler
    await manager.broadcast({
        "event": "delete",
        "unit_id": unit_id
    })
    
    return {"status": "deleted"}