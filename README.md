# Horizon Drift 3D — Open World (`Python` + `React` + `Three.js`)

Ek playable 3D open-world driving game **Python** backend aur **React + Three.js** frontend me!

## Features
- **Open-World City Grid:** Asphalt streets, lane markings, crosswalks, sidewalks, grass parks & central plaza fountain
- **Animated Trees:** Wind-swaying stylized pine & oak trees lining streets & parks
- **Animated Traffic Cars:** Autonomous AI cars with spinning wheels, headlights & taillights cruising in lanes
- **Drivable 3D Sports Car:** Acceleration, steering, drift/handbrake (`Space`), nitro boost (`Shift`), brake lights, spinning/steering front wheels & boost exhaust particles
- **Dynamic Day / Sunset / Night Cycle:** Auto-glowing streetlamps & building windows (`N` key)
- **3 Camera Modes:** Chase, Close Sport & Drone Top-Down (`C` key)
- **Live Mini-Map & HUD:** Speedometer (KM/H), Nitro meter, coins, distance, sound toggle (Web Audio engine hum + chime)
- **Python Backend API:** Serves built game + `/api/status`, `/api/world`, `/api/scores` leaderboard

## Controls
- `W / A / S / D` or Arrow Keys — Drive & Steer
- `Shift` — Nitro Boost
- `Space` — Drift / Handbrake
- `C` — Switch Camera
- `N` — Day / Sunset / Night
- `R` — Reset Car to Plaza
- Touch buttons available automatically on mobile screens

## Run Locally
```bash
# 1. Build React app
cd react-app
npm install
npm run build

# 2. Start Python server
cd ..
python backend/app.py
```
Open: `http://localhost:6100`

## Deploy (Docker)
Root `Dockerfile` builds `react-app` and runs `backend/app.py` on `$PORT` (default `6100`).
