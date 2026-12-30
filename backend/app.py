"""Lightweight Python stdlib HTTP server providing a REST API and serving frontend/."""

from __future__ import annotations

import json
import mimetypes
import re
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

HOST = "127.0.0.1"
PORT = 8000
FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"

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

    def _serve_static(self, rel_path: str) -> None:
        target = (FRONTEND_DIR / (rel_path.lstrip("/") or "index.html")).resolve()
        if not str(target).startswith(str(FRONTEND_DIR.resolve())) or not target.is_file():
            self._send_json(404, {"error": "Not found"})
            return
        mime, _ = mimetypes.guess_type(str(target))
        data = target.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", f"{mime or 'application/octet-stream'}; charset=utf-8")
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
