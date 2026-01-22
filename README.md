# 🛡️ Tactical C2 (Command & Control) System

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Docker](https://img.shields.io/badge/docker-supported-2496ED.svg)
![Status](https://img.shields.io/badge/status-active-success.svg)

## 📖 Overview
**C2 System** is a real-time geospatial situational awareness application designed to simulate military tactical operations. It provides a common operational picture (COP) with Blue Force Tracking (BFT), enemy identification, and tactical zone management using NATO symbology.

Built with modern web technologies and a robust geospatial backend, this system leverages **WebSocket** for instant updates and **PostGIS** for advanced spatial calculations.

## 🚀 Key Features

- **🗺️ Real-Time Map Interface:** Interactive tactical map with Day/Night/Satellite modes.
- **📡 Live Tracking:** Real-time movement updates of units via WebSocket.
- **⚔️ Friend vs. Foe:** Distinct NATO-style identification for Blue (Friendly) and Red (Hostile) forces.
- **📍 Context Menu Spawning:** Right-click anywhere on the map to deploy Tanks, Infantry, or UAVs.
- **🚧 Geofencing & Alerts:** Automatic breach detection when units enter restricted zones.
- **📊 Tactical Dashboard:** Live coordinate data (Lat/Lon) and unit status panels.
- **🤖 Combat & Deletion:** Toggle combat status or permanently remove units from the field.
- **🐳 Dockerized:** Fully containerized environment for easy deployment.

## 🛠️ Tech Stack

### Backend
- **Python 3.10+**
- **FastAPI:** High-performance API framework.
- **SQLAlchemy & GeoAlchemy2:** ORM for database interactions.
- **Shapely:** For geometric operations.
- **PostgreSQL + PostGIS:** Spatial database engine.

### Frontend
- **React (Vite):** Fast frontend tooling.
- **Leaflet & React-Leaflet:** Mapping library.
- **Leaflet-Draw:** For drawing tactical zones.

### DevOps
- **Docker & Docker Compose:** Container orchestration.

## 📦 Installation & Setup

### Prerequisites
- Docker Desktop installed and running.

### 1. Clone the Repository
```bash
git clone [https://github.com/serkanubayy/C2-system.git](https://github.com/serkanubayy/C2-system.git)
cd C2-system