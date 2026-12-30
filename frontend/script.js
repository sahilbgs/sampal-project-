const statusEl = document.getElementById("api-status");
const formEl = document.getElementById("task-form");
const inputEl = document.getElementById("task-input");
const listEl = document.getElementById("task-list");

const STORAGE_KEY = "sampal_project_tasks";
let apiOnline = false;
let tasks = [];

function saveLocal() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function loadLocal() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

function renderTasks() {
  listEl.innerHTML = "";
  for (const task of tasks) {
    const li = document.createElement("li");
    li.className = `task-item${task.done ? " done" : ""}`;

    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = Boolean(task.done);
    checkbox.addEventListener("change", () => toggleTask(task.id));

    const span = document.createElement("span");
    span.textContent = task.title;
    label.append(checkbox, span);

    const delBtn = document.createElement("button");
    delBtn.className = "delete-btn";
    delBtn.type = "button";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", () => deleteTask(task.id));

    li.append(label, delBtn);
    listEl.appendChild(li);
  }
}

async function init() {
  try {
    const res = await fetch("/api/status");
    if (!res.ok) throw new Error("offline");
    const info = await res.json();
    apiOnline = true;
    statusEl.classList.add("online");
    statusEl.textContent = `Backend Online · ${info.stack.join(" / ")}`;
    const taskRes = await fetch("/api/tasks");
    tasks = await taskRes.json();
  } catch {
    apiOnline = false;
    statusEl.textContent = "Offline Demo Mode (localStorage)";
    tasks = loadLocal();
    if (!tasks.length) {
      tasks = [{ id: 1, title: "Start python backend/app.py", done: false }];
      saveLocal();
    }
  }
  renderTasks();
}

async function addTask(title) {
  if (apiOnline) {
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    if (res.ok) tasks.push(await res.json());
  } else {
    tasks.push({ id: Date.now(), title, done: false });
    saveLocal();
  }
  renderTasks();
}

async function toggleTask(id) {
  if (apiOnline) {
    const res = await fetch(`/api/tasks/${id}`, { method: "PATCH" });
    if (res.ok) {
      const updated = await res.json();
      tasks = tasks.map((t) => (t.id === id ? updated : t));
    }
  } else {
    tasks = tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
    saveLocal();
  }
  renderTasks();
}

async function deleteTask(id) {
  if (apiOnline) {
    const res = await fetch(`/api/tasks/${id}`, { method: "DELETE" });
    if (res.ok) tasks = tasks.filter((t) => t.id !== id);
  } else {
    tasks = tasks.filter((t) => t.id !== id);
    saveLocal();
  }
  renderTasks();
}

formEl.addEventListener("submit", async (event) => {
  event.preventDefault();
  const title = inputEl.value.trim();
  if (!title) return;
  inputEl.value = "";
  await addTask(title);
});

init();
