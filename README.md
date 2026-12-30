# Sample Project (`Python` + `HTML` + `CSS` + `JS` + `React`)

Ek clean starter full-stack project jisme **Python backend**, **HTML/CSS/JS frontend**, aur **React (Vite) app** sab ek hi folder me organized hain.

## Folder Structure

```text
sampal-project/
├── backend/
│   ├── app.py              # Python stdlib REST API + static frontend server
│   └── requirements.txt
├── frontend/
│   ├── index.html          # HTML5 page
│   ├── styles.css          # Modern dark CSS
│   └── script.js           # Vanilla JS (API + localStorage fallback)
└── react-app/
    ├── index.html
    ├── package.json
    ├── vite.config.js      # Proxies /api to Python backend (:8000)
    └── src/
        ├── main.jsx
        ├── App.jsx
        └── index.css
```

## Run Instructions

### 1. Python Backend + HTML/CSS/JS Frontend (No pip install needed)
```bash
python backend/app.py
```
Open: `http://localhost:8000`

**API Endpoints:**
- `GET /api/status` — Server status & stack info
- `GET /api/tasks` — List tasks
- `POST /api/tasks` — Add task (`{"title": "..."}`)
- `PATCH /api/tasks/<id>` — Toggle task done status
- `DELETE /api/tasks/<id>` — Delete task

### 2. React App (Vite)
Ek alag terminal me (Python server chalu rakhein):
```bash
cd react-app
npm install
npm run dev
```
Open: `http://localhost:5173`
