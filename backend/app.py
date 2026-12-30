"""Python backend serving the React + Three.js 3D open-world game and score/world API."""

from __future__ import annotations

import json
import mimetypes
import os
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

HOST = os.environ.get("HOST", "0.0.0.0")
PORT = int(os.environ.get("PORT", "6100"))
BASE_DIR = Path(__file__).resolve().parent.parent
REACT_DIST_DIR = BASE_DIR / "react-dist"
SCORES_FILE = Path(__file__).resolve().parent / "scores.json"

WORLD_CONFIG: dict[str, Any] = {
    "name": "Horizon Drift 3D",
    "version": "1.0.0",
    "worldSize": 280,
    "blockSize": 48,
    "roadWidth": 14,
    "timeModes": ["day", "sunset", "night"],
    "defaultTime": "sunset",
    "trafficCount": 14,
    "coinCount": 24,
}


def load_scores() -> list[dict[str, Any]]:
    if not SCORES_FILE.is_file():
        return []
    try:
        data = json.loads(SCORES_FILE.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except (OSError, json.JSONDecodeError):
        return []


def save_scores(scores: list[dict[str, Any]]) -> None:
    scores = sorted(scores, key=lambda s: (int(s.get("coins", 0)), float(s.get("distance", 0))), reverse=True)[:10]
    SCORES_FILE.write_text(json.dumps(scores, indent=2), encoding="utf-8")


class GameHandler(BaseHTTPRequestHandler):
    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        return  # keep container logs clean

    def _send_json(self, status: int, payload: Any) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
        self.wfile.write(body)

    def _serve_static(self, rel_path: str) -> None:
        if not REACT_DIST_DIR.is_dir():
            self._send_json(
                503,
                {"error": "React build not found. Run 'cd react-app && npm run build' or deploy via Dockerfile."},
            )
            return
        clean = rel_path.lstrip("/") or "index.html"
        target = (REACT_DIST_DIR / clean).resolve()
        if not str(target).startswith(str(REACT_DIST_DIR.resolve())) or not target.is_file():
            target = (REACT_DIST_DIR / "index.html").resolve()
        mime, _ = mimetypes.guess_type(str(target))
        content_type = mime or "application/octet-stream"
        if content_type.startswith(("text/", "application/javascript", "application/json")):
            content_type += "; charset=utf-8"
        data = target.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self) -> None:  # noqa: N802
        self._send_json(200, {"ok": True})

    def do_GET(self) -> None:  # noqa: N802
        path = urlparse(self.path).path
        if path == "/api/status":
            self._send_json(
                200,
                {
                    "status": "ok",
                    "game": WORLD_CONFIG["name"],
                    "stack": ["Python", "React", "Three.js"],
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                },
            )
            return
        if path == "/api/world":
            self._send_json(200, WORLD_CONFIG)
            return
        if path == "/api/scores":
            self._send_json(200, load_scores())
            return
        self._serve_static(path)

    def do_POST(self) -> None:  # noqa: N802
        path = urlparse(self.path).path
        if path != "/api/scores":
            self._send_json(404, {"error": "Not found"})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            payload = json.loads(self.rfile.read(length).decode("utf-8")) if length > 0 else {}
        except (ValueError, json.JSONDecodeError):
            self._send_json(400, {"error": "Invalid JSON"})
            return

        name = str(payload.get("name", "Driver")).strip()[:20] or "Driver"
        coins = max(0, int(payload.get("coins", 0)))
        distance = max(0.0, round(float(payload.get("distance", 0.0)), 2))
        top_speed = max(0, int(payload.get("topSpeed", 0)))

        scores = load_scores()
        entry = {
            "name": name,
            "coins": coins,
            "distance": distance,
            "topSpeed": top_speed,
            "date": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M"),
        }
        scores.append(entry)
        save_scores(scores)
        self._send_json(201, {"saved": entry, "leaderboard": load_scores()})


def main() -> None:
    server = ThreadingHTTPServer((HOST, PORT), GameHandler)
    print(f"{WORLD_CONFIG['name']} server listening on http://{HOST}:{PORT}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down...")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
