import { useState, useEffect, useRef } from 'react'
import { MapContainer, TileLayer, Marker, Popup, useMapEvents, useMap, GeoJSON, LayersControl, Polyline } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import 'leaflet-draw/dist/leaflet.draw.css'
import 'leaflet-draw'
import './App.css'

// --- NATO İKON TASARIMI ---
const createTacticalIcon = (status, type, team, isSelected) => {
  let symbol = '👤'; 
  if (type === 'tank') symbol = '🛡️'; 
  if (type === 'uav') symbol = '✈️';  
  
  let borderColor = '#3b82f6'; // Mavi
  let bgColor = 'rgba(15, 23, 42, 0.9)';
  
  if (team === 'red') {
    borderColor = '#ef4444'; // Kırmızı
    symbol = '💀'; 
    if (type === 'tank') symbol = '🛡️'; 
    if (type === 'uav') symbol = '✈️';
  }

  let boxShadow = '0 0 5px rgba(0,0,0,0.8)';
  let scale = 1;

  if (isSelected) {
    borderColor = '#ffd700'; // GOLD
    boxShadow = '0 0 15px #ffd700'; 
    scale = 1.2; 
  }

  return L.divIcon({
    className: 'custom-icon',
    html: `<div style="
      width: 30px; height: 30px; background: ${bgColor};
      border: 2px solid ${borderColor};
      border-radius: ${team === 'red' ? '0' : '50%'};
      display: flex; align-items: center; justify-content: center;
      font-size: 18px; color: white; box-shadow: ${boxShadow};
      transform: scale(${scale}) rotate(${team === 'red' ? '45deg' : '0deg'});
      transition: all 0.3s ease;
    ">
      <div style="transform: rotate(${team === 'red' ? '-45deg' : '0deg'})">${symbol}</div>
    </div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -15]
  });
};

// --- ÇİZİM KONTROLCÜSÜ ---
function DrawControl({ onCreated }) {
  const map = useMap();
  useEffect(() => {
    const drawnItems = new L.FeatureGroup();
    map.addLayer(drawnItems);
    const drawControl = new L.Control.Draw({
      edit: { featureGroup: drawnItems, remove: true },
      draw: {
        marker: false, circle: false, circlemarker: false,
        polyline: true, rectangle: true,
        polygon: { allowIntersection: false, showArea: true, shapeOptions: { color: '#ef4444' } }
      }
    });
    map.addControl(drawControl);
    const handleDrawCreated = (e) => {
      drawnItems.addLayer(e.layer);
      if (onCreated) onCreated(e.layer.toGeoJSON());
    };
    map.on(L.Draw.Event.CREATED, handleDrawCreated);
    return () => { map.removeControl(drawControl); map.removeLayer(drawnItems); map.off(L.Draw.Event.CREATED, handleDrawCreated); };
  }, [map, onCreated]);
  return null;
}

// --- HARİTA ETKİLEŞİMLERİ ---
function MapClickEvents({ onMapClick, onRightClick, activeMode }) {
  const modeRef = useRef(activeMode);
  useEffect(() => { modeRef.current = activeMode; }, [activeMode]);

  useMapEvents({
    click(e) {
      if (modeRef.current !== 'move') return;
      const target = e.originalEvent.target;
      if (target.closest('button') || target.closest('.leaflet-popup-content-wrapper') || target.closest('.leaflet-draw-toolbar') || target.closest('.log-panel') || target.closest('.context-menu')) return;
      onMapClick(e.latlng.lat, e.latlng.lng);
    },
    contextmenu(e) {
      onRightClick(e);
    }
  });
  return null;
}

function App() {
  const center = [39.92, 32.85]; 
  const [units, setUnits] = useState([]);
  const [zones, setZones] = useState([]); 
  const [mode, setMode] = useState('info'); 
  const [selectedUnitId, setSelectedUnitId] = useState(null);
  const [trails, setTrails] = useState({});
  const [logs, setLogs] = useState([]);
  const [contextMenu, setContextMenu] = useState(null); 
  
  const selectedUnit = units.find(u => u.id === selectedUnitId);

  const addLog = (msg, type = 'info') => {
    const time = new Date().toLocaleTimeString('tr-TR', { hour12: false });
    setLogs(prev => [{ id: Date.now(), time, msg, type }, ...prev].slice(0, 50));
  };

  const ws = useRef(null);

  const spawnUnit = (type, team) => {
    if (!contextMenu) return;
    const randomNum = Math.floor(Math.random() * 900) + 100;
    const name = `${team === 'blue' ? 'Dost' : 'Düşman'}-${type.toUpperCase()}-${randomNum}`;
    const url = `http://127.0.0.1:8000/test-create-unit/?name=${name}&unit_type=${type}&team=${team}&lat=${contextMenu.lat}&lon=${contextMenu.lng}`;
    
    fetch(url, { method: 'POST' })
      .then(res => res.json())
      .then(data => {
        addLog(`${name} sahaya indirildi!`, team === 'red' ? 'alert' : 'info');
        setContextMenu(null);
        setTimeout(() => {
            fetch('http://127.0.0.1:8000/units/').then(res => res.json()).then(data => setUnits(data));
        }, 500);
      });
  };

  const deleteUnit = (unit) => {
    if (!window.confirm(`${unit.name} birliğini silmek istediğine emin misin?`)) return;
    fetch(`http://127.0.0.1:8000/units/${unit.id}`, { method: 'DELETE' })
      .then(() => { addLog(`${unit.name} haritadan silindi.`, 'alert'); });
  };

  const handleZoneCreated = (geoJSON) => {
    addLog("Bölge çizimi gönderiliyor...", "info");
    const payload = {
      name: "Operasyon Bölgesi " + Math.floor(Math.random() * 100),
      geometry: geoJSON.geometry 
    };
    fetch('http://127.0.0.1:8000/zones/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
    .then(res => res.json())
    .then(data => addLog(`✅ Bölge Kaydedildi! ID: ${data.id}`, "info"));
  };

  useEffect(() => {
    fetch('http://127.0.0.1:8000/units/').then(res => res.json()).then(data => setUnits(data));
    fetch('http://127.0.0.1:8000/zones/').then(res => res.json()).then(data => setZones(data));

    if (ws.current) return;
    const clientId = Math.floor(Math.random() * 10000);
    const socket = new WebSocket(`ws://127.0.0.1:8000/ws/${clientId}`);
    ws.current = socket;

    socket.onopen = () => addLog(`📡 Telsiz Kanalı Bağlandı: ${clientId}`, "info");
    socket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.event === "move") {
        setUnits(prev => prev.map(u => u.id === message.unit_id ? { ...u, position: message.new_pos } : u));
        setTrails(prev => {
          const currentPath = prev[message.unit_id] || [];
          return { ...prev, [message.unit_id]: [...currentPath, message.new_pos] };
        });
      } 
      else if (message.event === "status_change") {
        setUnits(prev => prev.map(u => {
          if (u.id === message.unit_id) {
            const protectedPosition = u.position ? [...u.position] : [39.92, 32.85];
            return { ...u, status: message.new_status, position: protectedPosition };
          }
          return u;
        }));
        addLog(`Durum Değişti: Birlik ${message.unit_id} -> ${message.new_status}`, "info");
      }
      else if (message.event === "breach") {
        addLog(`🚨 SINIR İHLALİ! ${message.unit_name} -> ${message.zone_name}`, "alert");
      }
      else if (message.event === "delete") {
        setUnits(prev => prev.filter(u => u.id !== message.unit_id)); 
        if (selectedUnitId === message.unit_id) setSelectedUnitId(null); 
      }
    };
    return () => { if (socket.readyState === 1) socket.close(); };
  }, [selectedUnitId]);

  const handleMoveOrder = (lat, lng) => {
    if (!selectedUnitId) { addLog("⚠️ ÖNCE BİR BİRLİK SEÇMELİSİN!", "alert"); return; }
    addLog(`Emir Verildi (Birlik ${selectedUnitId})`, "info");
    const unit = units.find(u => u.id === selectedUnitId);
    if (unit && unit.position) {
       setTrails(prev => ({ ...prev, [selectedUnitId]: [...(prev[selectedUnitId] || []), unit.position] }));
    }
    fetch(`http://127.0.0.1:8000/units/${selectedUnitId}/move`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat: lat, lon: lng })
    });
  };

  const toggleCombatMode = (unit) => {
    const newStatus = unit.status === 'combat' ? 'active' : 'combat';
    fetch(`http://127.0.0.1:8000/units/${unit.id}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus })
    });
  };

  const handleRightClick = (e) => {
    setContextMenu({ x: e.originalEvent.clientX, y: e.originalEvent.clientY, lat: e.latlng.lat, lng: e.latlng.lng });
  };
  const handleMapClick = (lat, lng) => {
    if (contextMenu) { setContextMenu(null); return; }
    handleMoveOrder(lat, lng);
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: '100vh' }} onClick={() => contextMenu && setContextMenu(null)}>
      
      {/* SAĞ TIK MENÜSÜ */}
      {contextMenu && (
        <div className="context-menu" style={{
          position: 'fixed', top: contextMenu.y, left: contextMenu.x,
          background: '#0f172a', border: '1px solid #334155', borderRadius: '8px',
          boxShadow: '0 4px 15px rgba(0,0,0,0.8)', zIndex: 9999, padding: '5px',
          minWidth: '160px'
        }}>
          <div style={{padding:'5px 10px', fontSize:'10px', color:'#64748b', borderBottom:'1px solid #1e293b', fontWeight:'bold'}}>BİRLİK EKLE</div>
          <div style={{padding:'5px', fontSize:'10px', color:'#3b82f6', background:'rgba(59, 130, 246, 0.1)', marginTop:'5px'}}>🔵 MAVİ TAKIM</div>
          <div onClick={() => spawnUnit('tank', 'blue')} style={{padding:'8px', color:'#3b82f6', cursor:'pointer', borderBottom:'1px solid #1e293b'}}>🛡️ Dost Tank</div>
          <div onClick={() => spawnUnit('infantry', 'blue')} style={{padding:'8px', color:'#3b82f6', cursor:'pointer', borderBottom:'1px solid #1e293b'}}>👤 Dost Piyade</div>
          <div onClick={() => spawnUnit('uav', 'blue')} style={{padding:'8px', color:'#3b82f6', cursor:'pointer'}}>✈️ Dost İHA</div>
          <div style={{padding:'5px', fontSize:'10px', color:'#ef4444', background:'rgba(239, 68, 68, 0.1)', marginTop:'5px'}}>🔴 KIRMIZI TAKIM</div>
          <div onClick={() => spawnUnit('tank', 'red')} style={{padding:'8px', color:'#ef4444', cursor:'pointer', borderBottom:'1px solid #1e293b'}}>🛡️ Düşman Tank</div>
          <div onClick={() => spawnUnit('infantry', 'red')} style={{padding:'8px', color:'#ef4444', cursor:'pointer', borderBottom:'1px solid #1e293b'}}>💀 Düşman Piyade</div>
          <div onClick={() => spawnUnit('uav', 'red')} style={{padding:'8px', color:'#ef4444', cursor:'pointer'}}>✈️ Düşman İHA</div>
        </div>
      )}

      {/* --- SAĞ ÜST PANELLER GRUBU (WRAPPER) --- */}
      {/* Bu div, içindeki elemanları dikey (column) dizer, böylece çakışma olmaz */}
      <div style={{
          position: 'absolute', top: '20px', right: '20px', zIndex: 1000,
          display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'flex-end'
      }}>

        {/* 1. KOMUTA PANELİ */}
        <div style={{
          background: 'rgba(15, 23, 42, 0.95)', padding: '15px', borderRadius: '12px',
          color: 'white', border: '1px solid #334155', boxShadow: '0 10px 25px rgba(0,0,0,0.5)',
          width: '100%' // Wrapper içinde genişlik ayarı
        }}>
          <h3 style={{margin: '0 0 10px 0', fontSize: '14px', color: '#94a3b8'}}>KOMUTA PANELİ</h3>
          <div onClick={() => setMode('info')} style={{
            padding: '10px', marginBottom: '8px', borderRadius: '6px', cursor: 'pointer',
            background: mode === 'info' ? '#3b82f6' : 'transparent', border: mode === 'info' ? '1px solid #60a5fa' : '1px solid #475569'
          }}><strong>👁️ İSTİHBARAT</strong></div>
          <div onClick={() => setMode('move')} style={{
            padding: '10px', borderRadius: '6px', cursor: 'pointer',
            background: mode === 'move' ? '#22c55e' : 'transparent', border: mode === 'move' ? '1px solid #4ade80' : '1px solid #475569'
          }}><strong>🚀 OPERASYON</strong></div>
          {selectedUnitId && (
            <div style={{marginTop: '10px', fontSize: '12px', color: '#ffd700', borderTop: '1px solid #475569', paddingTop: '5px'}}>
              🎯 Seçili Birlik ID: <strong>{selectedUnitId}</strong>
            </div>
          )}
        </div>

        {/* 2. TAKTİK GÖSTERGE PANELİ (BİRLİK KÜNYESİ) */}
        {selectedUnit && (
          <div style={{
              background: 'rgba(15, 23, 42, 0.95)', borderLeft: `4px solid ${selectedUnit.team === 'red' ? '#ef4444' : '#3b82f6'}`,
              padding: '15px', borderRadius: '8px', color: 'white', boxShadow: '0 10px 25px rgba(0,0,0,0.5)',
              fontFamily: 'monospace', width: '220px'
          }}>
              <h4 style={{margin: '0 0 10px 0', borderBottom: '1px solid #334155', paddingBottom: '5px', color: '#94a3b8', fontSize: '12px'}}>BİRLİK KÜNYESİ</h4>
              <div style={{fontSize: '14px', fontWeight: 'bold', marginBottom: '10px', color: selectedUnit.team === 'red' ? '#ef4444' : '#3b82f6'}}>
                  {selectedUnit.name}
              </div>
              <div style={{display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '12px', color: '#e2e8f0'}}>
                  <div style={{display: 'flex', justifyContent: 'space-between'}}><span>LAT:</span><span style={{color: '#ffd700'}}>{selectedUnit.position[0].toFixed(5)}</span></div>
                  <div style={{display: 'flex', justifyContent: 'space-between'}}><span>LON:</span><span style={{color: '#ffd700'}}>{selectedUnit.position[1].toFixed(5)}</span></div>
              </div>
          </div>
        )}

      </div> 
      {/* WRAPPER SONU */}

      <div className="log-panel">
        <div style={{borderBottom: '1px solid #475569', marginBottom: '5px', paddingBottom: '5px', fontWeight: 'bold', color: 'white'}}>
          📡 OPERASYON GÜNLÜĞÜ
        </div>
        {logs.map((log) => (
          <div key={log.id} className={`log-entry ${log.type}`}><span className="log-time">[{log.time}]</span>{log.msg}</div>
        ))}
      </div>

      <MapContainer center={center} zoom={6} scrollWheelZoom={true}>
        <LayersControl position="bottomright">
          <LayersControl.BaseLayer checked name="🌙 Gece Modu"><TileLayer url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"/></LayersControl.BaseLayer>
          <LayersControl.BaseLayer name="☀️ Gündüz Modu"><TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/></LayersControl.BaseLayer>
          <LayersControl.BaseLayer name="🛰️ Uydu"><TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"/></LayersControl.BaseLayer>
        </LayersControl>

        <DrawControl onCreated={handleZoneCreated} />
        {zones.map((zone) => (
          <GeoJSON key={`${zone.id}-${mode}`} data={zone.geometry} pathOptions={{ interactive: mode === 'info' }} style={{color: '#ef4444', weight: 2, opacity: 0.5, dashArray: '5, 10'}}>
            <Popup>⛔ {zone.name}</Popup>
          </GeoJSON>
        ))}
        {selectedUnitId && trails[selectedUnitId] && (
          <Polyline key={`trail-${selectedUnitId}`} positions={trails[selectedUnitId]} pathOptions={{ color: '#06b6d4', weight: 3, dashArray: '5, 10', opacity: 0.8 }} />
        )}

        <MapClickEvents onMapClick={handleMapClick} onRightClick={handleRightClick} activeMode={mode} />

        {units.map((unit) => (
          <Marker 
            key={unit.id} position={unit.position} 
            icon={createTacticalIcon(unit.status, unit.type, unit.team, selectedUnitId === unit.id)}
            eventHandlers={{ click: () => { setSelectedUnitId(unit.id); addLog(`Birlik Seçildi: ${unit.name}`, "info"); } }}
          >
            <Popup>
              <div style={{ textAlign: 'center', minWidth: '120px' }}>
                <strong style={{color: unit.team === 'red' ? '#ef4444' : '#3b82f6'}}>{unit.type ? unit.type.toUpperCase() : 'BİRLİK'}</strong>
                <hr style={{margin: '5px 0', opacity: 0.3}}/>
                <strong>{unit.name}</strong> <br />
                <div style={{display:'flex', gap:'5px', marginTop:'5px'}}>
                   <button onClick={(e) => { e.stopPropagation(); e.preventDefault(); toggleCombatMode(unit); }} style={{ flex:1, background: unit.status === 'combat' ? '#22c55e' : '#fbbf24', color: 'black', border: 'none', padding: '5px', cursor: 'pointer', borderRadius: '4px', fontWeight: 'bold', fontSize:'10px' }}>{unit.status === 'combat' ? 'NORMAL' : 'SAVAŞ'}</button>
                   <button onClick={(e) => { e.stopPropagation(); e.preventDefault(); deleteUnit(unit); }} style={{ flex:1, background: '#ef4444', color: 'white', border: 'none', padding: '5px', cursor: 'pointer', borderRadius: '4px', fontWeight: 'bold', fontSize:'10px' }}>YOK ET</button>
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  )
}

export default App