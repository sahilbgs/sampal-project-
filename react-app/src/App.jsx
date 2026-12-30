import { useEffect, useState } from "react";

export default function App() {
  const [status, setStatus] = useState("Checking Python backend…");
  const [online, setOnline] = useState(false);
  const [tasks, setTasks] = useState([]);
  const [title, setTitle] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/status");
        if (!res.ok) throw new Error("offline");
        const info = await res.json();
        setOnline(true);
        setStatus(`Backend Online · ${info.stack.join(" / ")}`);
        const taskRes = await fetch("/api/tasks");
        setTasks(await taskRes.json());
      } catch {
        setOnline(false);
        setStatus("Offline Mode — start python backend/app.py");
        setTasks([{ id: 1, title: "Connect Python backend API", done: false }]);
      }
    })();
  }, []);

  async function handleAdd(e) {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    setTitle("");
    if (online) {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: clean }),
      });
      if (res.ok) {
        const created = await res.json();
        setTasks((prev) => [...prev, created]);
      }
    } else {
      setTasks((prev) => [...prev, { id: Date.now(), title: clean, done: false }]);
    }
  }

  async function handleToggle(id) {
    if (online) {
      const res = await fetch(`/api/tasks/${id}`, { method: "PATCH" });
      if (res.ok) {
        const updated = await res.json();
        setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));
      }
    } else {
      setTasks((prev) =>
        prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
      );
    }
  }

  async function handleDelete(id) {
    if (online) {
      const res = await fetch(`/api/tasks/${id}`, { method: "DELETE" });
      if (res.ok) setTasks((prev) => prev.filter((t) => t.id !== id));
    } else {
      setTasks((prev) => prev.filter((t) => t.id !== id));
    }
  }

  return (
    <main className="app">
      <header className="hero">
        <span className="badge">React + Vite</span>
        <h1>Sample Project</h1>
        <p className={`pill ${online ? "online" : ""}`}>{status}</p>
      </header>

      <section className="card">
        <form onSubmit={handleAdd} className="row">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Add a task…"
            required
          />
          <button type="submit">Add</button>
        </form>

        <ul className="list">
          {tasks.map((task) => (
            <li key={task.id} className={task.done ? "done" : ""}>
              <label>
                <input
                  type="checkbox"
                  checked={task.done}
                  onChange={() => handleToggle(task.id)}
                />
                <span>{task.title}</span>
              </label>
              <button
                type="button"
                className="del"
                onClick={() => handleDelete(task.id)}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
