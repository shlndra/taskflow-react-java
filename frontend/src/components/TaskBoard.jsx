import { useEffect, useMemo, useState } from "react";

const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
const STORAGE_KEY = "taskflow_demo_tasks_v1";

const DEFAULT_DEMO_TASKS = [
  {
    id: "seed-101",
    title: "Design REST contract between TaskController.java and TaskBoard.jsx",
    status: "done",
    priority: "high",
    createdAt: "2026-12-26T10:00:00Z",
  },
  {
    id: "seed-102",
    title: "Add CORS preflight handling and status validation in Java API",
    status: "in_progress",
    priority: "high",
    createdAt: "2026-12-26T10:15:00Z",
  },
  {
    id: "seed-103",
    title: "Write responsive React task filters and priority indicators",
    status: "todo",
    priority: "medium",
    createdAt: "2026-12-26T10:30:00Z",
  },
  {
    id: "seed-104",
    title: "Containerize Java backend for one-click deployment",
    status: "todo",
    priority: "low",
    createdAt: "2026-12-26T10:45:00Z",
  },
];

const NEXT_STATUS = {
  todo: "in_progress",
  in_progress: "done",
  done: "todo",
};

const STATUS_LABEL = {
  todo: "Todo",
  in_progress: "In Progress",
  done: "Done",
};

function readDemoTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_DEMO_TASKS;
}

function saveDemoTasks(items) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

/**
 * Primary task management component wired directly to TaskController.java:
 *   GET    /api/tasks
 *   POST   /api/tasks
 *   PATCH  /api/tasks/{id}
 *   DELETE /api/tasks/{id}
 *
 * When deployed statically without a reachable Java backend (VITE_API_URL unset),
 * gracefully switches to labeled browser preview mode using localStorage.
 */
export default function TaskBoard() {
  const [tasks, setTasks] = useState([]);
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("medium");
  const [filter, setFilter] = useState("all");
  const [mode, setMode] = useState("connecting"); // "live" | "demo" | "connecting"
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const apiUrl = (path) => `${API_BASE}${path}`;

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch(apiUrl("/api/tasks"), {
          headers: { Accept: "application/json" },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (!Array.isArray(data)) throw new Error("Non-JSON response");
        if (active) {
          setTasks(data);
          setMode("live");
        }
      } catch {
        if (active) {
          setTasks(readDemoTasks());
          setMode("demo");
        }
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    setBusy(true);
    setError("");
    try {
      if (mode === "live") {
        const res = await fetch(apiUrl("/api/tasks"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: clean, status: "todo", priority }),
        });
        if (!res.ok) throw new Error("Failed to create task on Java API");
        const created = await res.json();
        setTasks((prev) => [created, ...prev]);
      } else {
        const created = {
          id: `demo-${Math.random().toString(36).slice(2, 8)}`,
          title: clean,
          status: "todo",
          priority,
          createdAt: new Date().toISOString(),
        };
        setTasks((prev) => {
          const next = [created, ...prev];
          saveDemoTasks(next);
          return next;
        });
      }
      setTitle("");
    } catch (err) {
      setError(err.message || "Could not create task.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCycleStatus(task) {
    const nextStatus = NEXT_STATUS[task.status] || "todo";
    setError("");
    try {
      if (mode === "live") {
        const res = await fetch(apiUrl(`/api/tasks/${task.id}`), {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        });
        if (!res.ok) throw new Error("Failed to update task on Java API");
        const updated = await res.json();
        setTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));
      } else {
        setTasks((prev) => {
          const next = prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t));
          saveDemoTasks(next);
          return next;
        });
      }
    } catch (err) {
      setError(err.message || "Could not update task.");
    }
  }

  async function handleDelete(id) {
    setError("");
    try {
      if (mode === "live") {
        const res = await fetch(apiUrl(`/api/tasks/${id}`), { method: "DELETE" });
        if (!res.ok) throw new Error("Failed to delete task on Java API");
      }
      setTasks((prev) => {
        const next = prev.filter((t) => t.id !== id);
        if (mode !== "live") saveDemoTasks(next);
        return next;
      });
    } catch (err) {
      setError(err.message || "Could not delete task.");
    }
  }

  const filtered = useMemo(() => {
    if (filter === "all") return tasks;
    return tasks.filter((t) => t.status === filter);
  }, [tasks, filter]);

  const counts = useMemo(
    () => ({
      all: tasks.length,
      todo: tasks.filter((t) => t.status === "todo").length,
      in_progress: tasks.filter((t) => t.status === "in_progress").length,
      done: tasks.filter((t) => t.status === "done").length,
    }),
    [tasks]
  );

  return (
    <section className="board">
      <div className="status-bar">
        <span className={`pill ${mode === "live" ? "pill-live" : "pill-demo"}`}>
          {mode === "live"
            ? "Live: Connected to TaskController.java (/api/tasks)"
            : mode === "demo"
              ? "Static Preview Mode (localStorage) — Set VITE_API_URL for live Java API"
              : "Connecting to TaskController.java..."}
        </span>
      </div>

      <form className="task-form" onSubmit={handleCreate}>
        <input
          type="text"
          placeholder="Add a task (e.g., Add JUnit tests for TaskController)..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          disabled={busy}
        />
        <select value={priority} onChange={(e) => setPriority(e.target.value)} disabled={busy}>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <button type="submit" disabled={busy || !title.trim()}>
          {busy ? "Adding..." : "Add Task"}
        </button>
      </form>

      {error && <p className="error-msg">{error}</p>}

      <div className="filters">
        {[
          ["all", `All (${counts.all})`],
          ["todo", `Todo (${counts.todo})`],
          ["in_progress", `In Progress (${counts.in_progress})`],
          ["done", `Done (${counts.done})`],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`filter-btn ${filter === key ? "active" : ""}`}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>

      <ul className="task-list">
        {filtered.length === 0 ? (
          <li className="empty">No tasks match this filter yet.</li>
        ) : (
          filtered.map((task) => (
            <li key={task.id} className={`task-card status-${task.status}`}>
              <div className="task-main">
                <button
                  type="button"
                  className={`status-btn st-${task.status}`}
                  onClick={() => handleCycleStatus(task)}
                  title="Click to cycle status"
                >
                  {STATUS_LABEL[task.status] || task.status}
                </button>
                <span className={`task-title ${task.status === "done" ? "done-text" : ""}`}>
                  {task.title}
                </span>
              </div>
              <div className="task-meta">
                <span className={`prio prio-${task.priority}`}>{task.priority}</span>
                <button
                  type="button"
                  className="del-btn"
                  onClick={() => handleDelete(task.id)}
                  aria-label="Delete task"
                >
                  Delete
                </button>
              </div>
            </li>
          ))
        )}
      </ul>

      <footer className="contract-note">
        <strong>Contract:</strong> <code>GET / POST /api/tasks</code> &amp;{" "}
        <code>PATCH / DELETE /api/tasks/&#123;id&#125;</code> served by{" "}
        <code>TaskController.java</code>.
      </footer>
    </section>
  );
}
