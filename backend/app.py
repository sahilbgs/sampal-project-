"""Lightweight Python stdlib HTTP server providing a REST API and serving frontend/."""

from __future__ import annotations

import json
import mimetypes
import os
import re
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

HOST = os.environ.get("HOST", "0.0.0.0")
PORT = int(os.environ.get("PORT", "8000"))
BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = BASE_DIR / "frontend"
REACT_DIST_DIR = BASE_DIR / "react-dist"

TASKS: list[dict[str, Any]] = [
    {"id": 1, "title": "Explore Python REST API", "done": True},
    {"id": 2, "title": "Customize HTML, CSS & JS frontend", "done": False},
    {"id": 3, "title": "Run React Vite app", "done": False},
]
_NEXT_ID = 4


class AppHandler(BaseHTTPRequestHandler):
    def _send_json(self, status: int, payload: Any) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self) -> dict[str, Any]:
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            return {}
        return json.loads(self.rfile.read(length).decode("utf-8"))

    def _serve_file(self, base_dir: Path, rel_path: str, spa_fallback: bool = False) -> None:
        clean = rel_path.lstrip("/") or "index.html"
        target = (base_dir / clean).resolve()
        if not str(target).startswith(str(base_dir.resolve())):
            self._send_json(404, {"error": "Not found"})
            return
        if not target.is_file():
            if spa_fallback and (base_dir / "index.html").is_file():
                target = (base_dir / "index.html").resolve()
            else:
                self._send_json(404, {"error": "Not found"})
                return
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

    def _serve_static(self, rel_path: str) -> None:
        if rel_path == "/vanilla":
            self.send_response(301)
            self.send_header("Location", "/vanilla/")
            self.end_headers()
            return
        if rel_path.startswith("/vanilla/"):
            sub = rel_path[len("/vanilla"):]
            self._serve_file(FRONTEND_DIR, sub, spa_fallback=True)
            return
        if REACT_DIST_DIR.is_dir():
            self._serve_file(REACT_DIST_DIR, rel_path, spa_fallback=True)
            return
        self._serve_file(FRONTEND_DIR, rel_path, spa_fallback=True)

    def do_OPTIONS(self) -> None:  # noqa: N802
        self._send_json(200, {"ok": True})

    def do_GET(self) -> None:  # noqa: N802
        path = urlparse(self.path).path
        if path == "/api/status":
            self._send_json(
                200,
                {
                    "status": "ok",
                    "stack": ["Python", "HTML", "CSS", "JavaScript", "React"],
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                    "taskCount": len(TASKS),
                },
            )
            return
        if path == "/api/tasks":
            self._send_json(200, TASKS)
            return
        self._serve_static(path)

    def do_POST(self) -> None:  # noqa: N802
        global _NEXT_ID
        path = urlparse(self.path).path
        if path != "/api/tasks":
            self._send_json(404, {"error": "Not found"})
            return
        try:
            data = self._read_json()
        except json.JSONDecodeError:
            self._send_json(400, {"error": "Invalid JSON"})
            return
        title = str(data.get("title", "")).strip()
        if not title:
            self._send_json(400, {"error": "title is required"})
            return
        task = {"id": _NEXT_ID, "title": title, "done": False}
        _NEXT_ID += 1
        TASKS.append(task)
        self._send_json(201, task)

    def do_PATCH(self) -> None:  # noqa: N802
        match = re.fullmatch(r"/api/tasks/(\d+)", urlparse(self.path).path)
        if not match:
            self._send_json(404, {"error": "Not found"})
            return
        task_id = int(match.group(1))
        for task in TASKS:
            if task["id"] == task_id:
                task["done"] = not task["done"]
                self._send_json(200, task)
                return
        self._send_json(404, {"error": "Task not found"})

    def do_DELETE(self) -> None:  # noqa: N802
        match = re.fullmatch(r"/api/tasks/(\d+)", urlparse(self.path).path)
        if not match:
            self._send_json(404, {"error": "Not found"})
            return
        task_id = int(match.group(1))
        for index, task in enumerate(TASKS):
            if task["id"] == task_id:
                removed = TASKS.pop(index)
                self._send_json(200, removed)
                return
        self._send_json(404, {"error": "Task not found"})


def main() -> None:
    server = ThreadingHTTPServer((HOST, PORT), AppHandler)
    print(f"Serving sampal-project on http://{HOST}:{PORT}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down...")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
