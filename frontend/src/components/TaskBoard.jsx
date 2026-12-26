import { useEffect, useMemo, useRef, useState } from "react";

const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
const STORAGE_KEY = "taskflow_workspace_v2";

const STATUSES = [
  { key: "todo", label: "Todo" },
  { key: "in_progress", label: "In Progress" },
  { key: "in_review", label: "In Review" },
  { key: "done", label: "Done" },
];

const LABELS = [
  { key: "all", label: "All" },
  { key: "ml", label: "ml" },
  { key: "inference", label: "inference" },
  { key: "backend", label: "backend" },
  { key: "eval", label: "eval" },
  { key: "infra", label: "infra" },
];

const LABEL_DOT = {
  ml: "#7c3aed",
  inference: "#0284c7",
  backend: "#0f766e",
  eval: "#b45309",
  infra: "#475569",
};

const SEED_ITEMS = [
  {
    id: "tf108a2c",
    key: "TF-108",
    title: "Evaluate quantized reranker latency on 500-query holdout",
    description:
      "Measure cold-start memory, p50/p95 latency, and MRR@10 delta against the fp32 baseline.",
    status: "in_progress",
    priority: "high",
    label: "eval",
    assignee: "Shailender",
    createdAt: "2026-12-26T09:15:00Z",
    updatedAt: "2026-12-26T11:20:00Z",
  },
  {
    id: "tf107b4d",
    key: "TF-107",
    title: "Add exponential backoff and dead-letter queue for webhook retries",
    description:
      "Retry 5xx and timeout deliveries up to 4 times with jitter before quarantining payloads.",
    status: "todo",
    priority: "high",
    label: "backend",
    assignee: "Shailender",
    createdAt: "2026-12-26T06:45:00Z",
    updatedAt: "2026-12-26T06:45:00Z",
  },
  {
    id: "tf106e91",
    key: "TF-106",
    title: "Backfill macro-F1 confusion matrices across 90 experiment runs",
    description:
      "Export per-class precision/recall tables and Friedman/Nemenyi significance summaries.",
    status: "done",
    priority: "medium",
    label: "ml",
    assignee: "Shailender",
    createdAt: "2026-12-25T18:10:00Z",
    updatedAt: "2026-12-26T05:10:00Z",
  },
  {
    id: "tf105c12",
    key: "TF-105",
    title: "Cap token budget per extraction pass in document parser",
    description:
      "Truncate low-entropy boilerplate sections before invoking the fallback LLM endpoint.",
    status: "in_progress",
    priority: "medium",
    label: "inference",
    assignee: "Shailender",
    createdAt: "2026-12-25T13:30:00Z",
    updatedAt: "2026-12-25T17:05:00Z",
  },
  {
    id: "tf104d70",
    key: "TF-104",
    title: "Instrument p95 endpoint timings and structured JSON request logs",
    description:
      "Emit method, route, status code, and duration_ms per request to simplify tail-latency debugging.",
    status: "todo",
    priority: "medium",
    label: "infra",
    assignee: "Shailender",
    createdAt: "2026-12-25T08:15:00Z",
    updatedAt: "2026-12-25T08:15:00Z",
  },
  {
    id: "tf103f55",
    key: "TF-103",
    title: "Fix idempotency check on duplicate invoice PDF ingestion",
    description:
      "Hash normalized text + vendor ID before insert to prevent duplicate ledger entries during retries.",
    status: "done",
    priority: "high",
    label: "backend",
    assignee: "Shailender",
    createdAt: "2026-12-24T14:40:00Z",
    updatedAt: "2026-12-25T09:00:00Z",
  },
  {
    id: "tf102a88",
    key: "TF-102",
    title: "Benchmark sliding-window chunk overlap for clause recall",
    description:
      "Compare 64, 128, and 192 token overlaps on 200 annotated legal paragraphs and track recall@5.",
    status: "todo",
    priority: "low",
    label: "eval",
    assignee: "Shailender",
    createdAt: "2026-12-24T11:05:00Z",
    updatedAt: "2026-12-24T11:05:00Z",
  },
  {
    id: "tf101k09",
    key: "TF-101",
    title: "Enforce strict JSON schema validation on tool-call arguments",
    description:
      "Reject malformed model outputs before dispatching downstream handlers; return structured retry hints.",
    status: "in_review",
    priority: "high",
    label: "inference",
    assignee: "Shailender",
    createdAt: "2026-12-24T09:20:00Z",
    updatedAt: "2026-12-26T08:30:00Z",
  },
];

const NEXT_STATUS = {
  todo: "in_progress",
  in_progress: "in_review",
  in_review: "done",
  done: "todo",
};

function readCache() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage restrictions
  }
  return SEED_ITEMS;
}

function writeCache(items) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage restrictions
  }
}

function nextIssueKey(items) {
  let max = 100;
  for (const t of items) {
    const m = /^TF-(\d+)$/.exec(t.key || "");
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `TF-${max + 1}`;
}

function formatShortDate(iso) {
  if (!iso) return "";
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${Math.max(mins, 1)}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 14) return `${days}d`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function initials(name) {
  return (name || "S")
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function StatusIcon({ status }) {
  if (status === "done") {
    return (
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <circle cx="8" cy="8" r="6.5" fill="#18181b" stroke="#18181b" strokeWidth="1" />
        <path d="M5 8.1 7.1 10.2 11.2 6" stroke="#fafafa" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (status === "in_review") {
    return (
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <circle cx="8" cy="8" r="6.25" stroke="#0284c7" strokeWidth="1.5" />
        <path d="M8 3.5a4.5 4.5 0 0 1 4.5 4.5H8V3.5Z" fill="#0284c7" />
        <circle cx="8" cy="8" r="1.5" fill="#0284c7" />
      </svg>
    );
  }
  if (status === "in_progress") {
    return (
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <circle cx="8" cy="8" r="6.25" stroke="#b45309" strokeWidth="1.5" />
        <path d="M8 3.8a4.2 4.2 0 1 1 0 8.4V3.8Z" fill="#b45309" />
      </svg>
    );
  }
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="6.25" stroke="#a1a1aa" strokeWidth="1.5" />
    </svg>
  );
}

function PriorityBars({ priority }) {
  const active = priority === "high" ? 3 : priority === "medium" ? 2 : 1;
  const color = priority === "high" ? "#dc2626" : "#52525b";
  return (
    <span className="prio-bars" title={`Priority: ${priority}`} aria-label={`Priority: ${priority}`}>
      <svg width="14" height="12" viewBox="0 0 14 12" fill="none" aria-hidden="true">
        <rect x="1" y="7" width="2.4" height="4" rx="0.6" fill={active >= 1 ? color : "#d4d4d8"} />
        <rect x="5.4" y="4.5" width="2.4" height="6.5" rx="0.6" fill={active >= 2 ? color : "#d4d4d8"} />
        <rect x="9.8" y="2" width="2.4" height="9" rx="0.6" fill={active >= 3 ? color : "#d4d4d8"} />
      </svg>
    </span>
  );
}

/**
 * Engineering issue workspace wired directly to TaskController.java:
 *   GET    /api/tasks?status=&label=&q=
 *   POST   /api/tasks
 *   PATCH  /api/tasks/{id}
 *   DELETE /api/tasks/{id}
 */
export default function TaskBoard() {
  const [tasks, setTasks] = useState([]);
  const [view, setView] = useState("board"); // "board" | "list"
  const [labelFilter, setLabelFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [apiState, setApiState] = useState("connecting"); // "live" | "local" | "connecting"
  const [latencyMs, setLatencyMs] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [dragOverCol, setDragOverCol] = useState(null);
  const [draggingId, setDraggingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [error, setError] = useState("");
  const [showPayload, setShowPayload] = useState(false);

  const [draft, setDraft] = useState({
    title: "",
    description: "",
    status: "todo",
    priority: "medium",
    label: "inference",
    assignee: "Shailender",
  });

  const searchRef = useRef(null);
  const apiUrl = (path) => `${API_BASE}${path}`;

  useEffect(() => {
    let alive = true;
    async function bootstrap() {
      const t0 = performance.now();
      try {
        const res = await fetch(apiUrl("/api/tasks"), {
          headers: { Accept: "application/json" },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (!Array.isArray(data)) throw new Error("Unexpected response");
        const headerMs = res.headers.get("X-Response-Time-Ms");
        if (alive) {
          setTasks(data);
          setApiState("live");
          setLatencyMs(headerMs ? Number(headerMs).toFixed(1) : (performance.now() - t0).toFixed(1));
        }
      } catch {
        if (alive) {
          setTasks(readCache());
          setApiState("local");
          setLatencyMs(null);
        }
      }
    }
    bootstrap();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    function onKey(e) {
      const tag = (e.target?.tagName || "").toLowerCase();
      const inInput = tag === "input" || tag === "textarea" || tag === "select";
      if (e.key === "Escape") {
        setSelectedId(null);
        setComposerOpen(false);
        setConfirmDeleteId(null);
        return;
      }
      if (inInput) return;
      if (e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key.toLowerCase() === "c") {
        e.preventDefault();
        setComposerOpen(true);
      } else if (e.key.toLowerCase() === "b") {
        setView((v) => (v === "board" ? "list" : "board"));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function persistCreate(e) {
    e.preventDefault();
    const cleanTitle = draft.title.trim();
    if (!cleanTitle) return;
    setError("");
    try {
      if (apiState === "live") {
        const res = await fetch(apiUrl("/api/tasks"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...draft, title: cleanTitle }),
        });
        if (!res.ok) throw new Error(`POST /api/tasks failed (${res.status})`);
        const created = await res.json();
        const headerMs = res.headers.get("X-Response-Time-Ms");
        if (headerMs) setLatencyMs(Number(headerMs).toFixed(1));
        setTasks((prev) => [created, ...prev]);
      } else {
        const now = new Date().toISOString();
        setTasks((prev) => {
          const created = {
            id: Math.random().toString(36).slice(2, 10),
            key: nextIssueKey(prev),
            title: cleanTitle,
            description: draft.description.trim(),
            status: draft.status,
            priority: draft.priority,
            label: draft.label,
            assignee: draft.assignee.trim() || "Shailender",
            createdAt: now,
            updatedAt: now,
          };
          const next = [created, ...prev];
          writeCache(next);
          return next;
        });
      }
      setDraft({
        title: "",
        description: "",
        status: "todo",
        priority: "medium",
        label: "inference",
        assignee: "Shailender",
      });
      setComposerOpen(false);
    } catch (err) {
      setError(err.message || "Create failed");
    }
  }

  async function patchTask(id, patch) {
    setError("");
    const optimisticAt = new Date().toISOString();
    setTasks((prev) => {
      const next = prev.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: optimisticAt } : t));
      if (apiState !== "live") writeCache(next);
      return next;
    });
    if (apiState === "live") {
      try {
        const res = await fetch(apiUrl(`/api/tasks/${id}`), {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
        if (!res.ok) throw new Error(`PATCH /api/tasks/${id} failed (${res.status})`);
        const updated = await res.json();
        const headerMs = res.headers.get("X-Response-Time-Ms");
        if (headerMs) setLatencyMs(Number(headerMs).toFixed(1));
        setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));
      } catch (err) {
        setError(err.message || "Update failed");
      }
    }
  }

  async function deleteTask(id) {
    setError("");
    try {
      if (apiState === "live") {
        const res = await fetch(apiUrl(`/api/tasks/${id}`), { method: "DELETE" });
        if (!res.ok) throw new Error(`DELETE /api/tasks/${id} failed (${res.status})`);
      }
      setTasks((prev) => {
        const next = prev.filter((t) => t.id !== id);
        if (apiState !== "live") writeCache(next);
        return next;
      });
      if (selectedId === id) setSelectedId(null);
      setConfirmDeleteId(null);
    } catch (err) {
      setError(err.message || "Delete failed");
    }
  }

  const visibleTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (labelFilter !== "all" && t.label !== labelFilter) return false;
      if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;
      if (
        q &&
        !(
          (t.title || "").toLowerCase().includes(q) ||
          (t.key || "").toLowerCase().includes(q) ||
          (t.description || "").toLowerCase().includes(q) ||
          (t.label || "").toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });
  }, [tasks, labelFilter, priorityFilter, search]);

  const labelCounts = useMemo(() => {
    const counts = { all: tasks.length };
    for (const l of LABELS) {
      if (l.key !== "all") counts[l.key] = 0;
    }
    for (const t of tasks) {
      if (counts[t.label] !== undefined) counts[t.label] += 1;
    }
    return counts;
  }, [tasks]);

  const doneCount = useMemo(() => tasks.filter((t) => t.status === "done").length, [tasks]);
  const completionPct = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;
  const selected = useMemo(() => tasks.find((t) => t.id === selectedId) || null, [tasks, selectedId]);

  function onDropColumn(colKey) {
    setDragOverCol(null);
    if (!draggingId) return;
    const item = tasks.find((t) => t.id === draggingId);
    setDraggingId(null);
    if (item && item.status !== colKey) {
      patchTask(item.id, { status: colKey });
    }
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand-group">
          <span className="brand-mark" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <rect x="1.5" y="1.5" width="5.5" height="5.5" rx="1.2" fill="#09090b" />
              <rect x="9" y="1.5" width="5.5" height="5.5" rx="1.2" fill="#09090b" fillOpacity="0.35" />
              <rect x="1.5" y="9" width="5.5" height="5.5" rx="1.2" fill="#09090b" fillOpacity="0.65" />
              <rect x="9" y="9" width="5.5" height="5.5" rx="1.2" fill="#09090b" />
            </svg>
          </span>
          <span className="brand-name">TaskFlow</span>
          <span className="crumb-sep">/</span>
          <span className="crumb-ws">ai-eng</span>
        </div>

        <div className="topbar-center">
          <div className="search-wrap">
            <svg className="search-ico" width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <circle cx="7" cy="7" r="4.8" stroke="#71717a" strokeWidth="1.5" />
              <path d="m10.8 10.8 3.2 3.2" stroke="#71717a" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            <input
              ref={searchRef}
              className="search-input"
              type="text"
              placeholder="Filter issues..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {!search && <kbd className="kbd">/</kbd>}
          </div>
        </div>

        <div className="topbar-right">
          <span
            className="api-indicator"
            title={
              apiState === "live"
                ? "Connected to Java TaskController (/api/tasks)"
                : "Running on browser cache. Set VITE_API_URL to attach live Java backend."
            }
          >
            <span className={`dot ${apiState === "live" ? "dot-live" : "dot-local"}`} />
            {apiState === "live"
              ? `api live${latencyMs ? ` · ${latencyMs}ms` : ""}`
              : apiState === "local"
                ? "local store"
                : "connecting"}
          </span>

          <div className="seg" role="tablist" aria-label="Workspace view">
            <button
              type="button"
              role="tab"
              aria-selected={view === "board"}
              className={`seg-btn ${view === "board" ? "seg-active" : ""}`}
              onClick={() => setView("board")}
            >
              Board
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === "list"}
              className={`seg-btn ${view === "list" ? "seg-active" : ""}`}
              onClick={() => setView("list")}
            >
              List
            </button>
          </div>

          <button
            type="button"
            className="btn-primary"
            onClick={() => setComposerOpen(true)}
          >
            <span className="plus">+</span> New issue
          </button>
        </div>
      </header>

      <div className="toolbar">
        <div className="label-tabs" role="tablist" aria-label="Label filter">
          {LABELS.map((l) => (
            <button
              key={l.key}
              type="button"
              role="tab"
              aria-selected={labelFilter === l.key}
              className={`tab ${labelFilter === l.key ? "tab-active" : ""}`}
              onClick={() => setLabelFilter(l.key)}
            >
              {l.key !== "all" && (
                <span className="tag-dot" style={{ backgroundColor: LABEL_DOT[l.key] }} />
              )}
              <span>{l.label}</span>
              <span className="tab-count">{labelCounts[l.key] ?? 0}</span>
            </button>
          ))}
        </div>

        <div className="toolbar-right">
          <select
            className="compact-select"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            aria-label="Filter by priority"
          >
            <option value="all">All priorities</option>
            <option value="high">High priority</option>
            <option value="medium">Medium priority</option>
            <option value="low">Low priority</option>
          </select>

          <div className="progress-meta" title={`${completionPct}% completed`}>
            <span className="mono-muted">
              {doneCount}/{tasks.length} done
            </span>
            <span className="meter">
              <span className="meter-fill" style={{ width: `${completionPct}%` }} />
            </span>
          </div>
        </div>
      </div>

      {error && (
        <div className="inline-error">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")}>Dismiss</button>
        </div>
      )}

      {view === "board" ? (
        <main className="board-grid">
          {STATUSES.map((col) => {
            const colItems = visibleTasks.filter((t) => t.status === col.key);
            return (
              <section
                key={col.key}
                className={`column ${dragOverCol === col.key ? "column-drop" : ""}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverCol(col.key);
                }}
                onDragLeave={() => setDragOverCol(null)}
                onDrop={() => onDropColumn(col.key)}
              >
                <div className="col-head">
                  <div className="col-title-wrap">
                    <StatusIcon status={col.key} />
                    <span className="col-title">{col.label}</span>
                    <span className="col-count">{colItems.length}</span>
                  </div>
                  <button
                    type="button"
                    className="col-add"
                    title={`Add to ${col.label}`}
                    onClick={() => {
                      setDraft((d) => ({ ...d, status: col.key }));
                      setComposerOpen(true);
                    }}
                  >
                    +
                  </button>
                </div>

                <div className="col-cards">
                  {colItems.length === 0 ? (
                    <div className="col-empty">Drop issue here</div>
                  ) : (
                    colItems.map((task) => (
                      <article
                        key={task.id}
                        draggable
                        onDragStart={() => setDraggingId(task.id)}
                        onDragEnd={() => {
                          setDraggingId(null);
                          setDragOverCol(null);
                        }}
                        onClick={() => {
                          setSelectedId(task.id);
                          setConfirmDeleteId(null);
                          setShowPayload(false);
                        }}
                        className={`card ${selectedId === task.id ? "card-selected" : ""} ${
                          draggingId === task.id ? "card-dragging" : ""
                        }`}
                      >
                        <div className="card-top">
                          <span className="issue-key">{task.key}</span>
                          <PriorityBars priority={task.priority} />
                        </div>
                        <p className={`card-title ${task.status === "done" ? "text-done" : ""}`}>
                          {task.title}
                        </p>
                        <div className="card-foot">
                          <span className="label-chip">
                            <span
                              className="tag-dot"
                              style={{ backgroundColor: LABEL_DOT[task.label] || "#71717a" }}
                            />
                            {task.label}
                          </span>
                          <div className="card-right-meta">
                            <span className="age">{formatShortDate(task.updatedAt || task.createdAt)}</span>
                            <span className="avatar" title={task.assignee}>
                              {initials(task.assignee)}
                            </span>
                          </div>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </main>
      ) : (
        <main className="list-surface">
          <div className="list-head">
            <span>Status</span>
            <span>Key</span>
            <span>Title</span>
            <span>Label</span>
            <span>Priority</span>
            <span>Owner</span>
            <span style={{ textAlign: "right" }}>Updated</span>
          </div>
          {visibleTasks.length === 0 ? (
            <div className="list-empty">No issues match the current filters.</div>
          ) : (
            visibleTasks.map((task) => (
              <div
                key={task.id}
                className={`list-row ${selectedId === task.id ? "list-row-selected" : ""}`}
                onClick={() => {
                  setSelectedId(task.id);
                  setConfirmDeleteId(null);
                  setShowPayload(false);
                }}
              >
                <button
                  type="button"
                  className="status-trigger"
                  title="Advance status"
                  onClick={(e) => {
                    e.stopPropagation();
                    patchTask(task.id, { status: NEXT_STATUS[task.status] || "todo" });
                  }}
                >
                  <StatusIcon status={task.status} />
                </button>
                <span className="issue-key">{task.key}</span>
                <span className={`row-title ${task.status === "done" ? "text-done" : ""}`}>
                  {task.title}
                </span>
                <span className="label-chip">
                  <span
                    className="tag-dot"
                    style={{ backgroundColor: LABEL_DOT[task.label] || "#71717a" }}
                  />
                  {task.label}
                </span>
                <span className="row-prio">
                  <PriorityBars priority={task.priority} />
                  <span>{task.priority}</span>
                </span>
                <span className="row-owner">
                  <span className="avatar">{initials(task.assignee)}</span>
                </span>
                <span className="age" style={{ textAlign: "right" }}>
                  {formatShortDate(task.updatedAt || task.createdAt)}
                </span>
              </div>
            ))
          )}
        </main>
      )}

      <footer className="statusbar">
        <div className="sb-left">
          <span>
            <kbd className="kbd-sm">C</kbd> new
          </span>
          <span>
            <kbd className="kbd-sm">/</kbd> search
          </span>
          <span>
            <kbd className="kbd-sm">B</kbd> view
          </span>
          <span className="sb-hide-sm">
            {view === "board"
              ? "Drag cards across columns to update status"
              : "Click status icon to advance · click row to inspect"}
          </span>
        </div>
        <div className="sb-right">
          <span>TaskController.java</span>
          <span className="sb-sep">·</span>
          <span>TaskBoard.jsx</span>
          <span className="sb-sep">·</span>
          <a
            href="https://github.com/shlndra/taskflow-react-java"
            target="_blank"
            rel="noreferrer"
          >
            GitHub
          </a>
        </div>
      </footer>

      {composerOpen && (
        <div className="overlay" onClick={() => setComposerOpen(false)}>
          <form
            className="modal"
            onClick={(e) => e.stopPropagation()}
            onSubmit={persistCreate}
          >
            <div className="modal-head">
              <span className="modal-title">New issue</span>
              <button
                type="button"
                className="icon-close"
                onClick={() => setComposerOpen(false)}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <input
              autoFocus
              className="modal-title-input"
              type="text"
              placeholder="Issue title"
              value={draft.title}
              onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
            />
            <textarea
              className="modal-desc-input"
              rows={4}
              placeholder="Technical notes, acceptance criteria, or benchmark target..."
              value={draft.description}
              onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
            />
            <div className="modal-fields">
              <label>
                <span>Status</span>
                <select
                  value={draft.status}
                  onChange={(e) => setDraft((d) => ({ ...d, status: e.target.value }))}
                >
                  {STATUSES.map((s) => (
                    <option key={s.key} value={s.key}>{s.label}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Priority</span>
                <select
                  value={draft.priority}
                  onChange={(e) => setDraft((d) => ({ ...d, priority: e.target.value }))}
                >
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </label>
              <label>
                <span>Label</span>
                <select
                  value={draft.label}
                  onChange={(e) => setDraft((d) => ({ ...d, label: e.target.value }))}
                >
                  {LABELS.filter((l) => l.key !== "all").map((l) => (
                    <option key={l.key} value={l.key}>{l.label}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="modal-foot">
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setComposerOpen(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={!draft.title.trim()}>
                Create issue
              </button>
            </div>
          </form>
        </div>
      )}

      {selected && (
        <aside className="drawer" aria-label="Issue details">
          <div className="drawer-head">
            <div className="drawer-key-wrap">
              <StatusIcon status={selected.status} />
              <span className="issue-key">{selected.key}</span>
            </div>
            <button
              type="button"
              className="icon-close"
              onClick={() => setSelectedId(null)}
              aria-label="Close drawer"
            >
              ×
            </button>
          </div>

          <div className="drawer-body">
            <textarea
              className="drawer-title-input"
              rows={2}
              value={selected.title}
              onChange={(e) => patchTask(selected.id, { title: e.target.value })}
            />
            <textarea
              className="drawer-desc-input"
              rows={5}
              placeholder="Add engineering notes..."
              value={selected.description || ""}
              onChange={(e) => patchTask(selected.id, { description: e.target.value })}
            />

            <div className="prop-grid">
              <span className="prop-label">Status</span>
              <select
                className="prop-control"
                value={selected.status}
                onChange={(e) => patchTask(selected.id, { status: e.target.value })}
              >
                {STATUSES.map((s) => (
                  <option key={s.key} value={s.key}>{s.label}</option>
                ))}
              </select>

              <span className="prop-label">Priority</span>
              <select
                className="prop-control"
                value={selected.priority}
                onChange={(e) => patchTask(selected.id, { priority: e.target.value })}
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>

              <span className="prop-label">Label</span>
              <select
                className="prop-control"
                value={selected.label}
                onChange={(e) => patchTask(selected.id, { label: e.target.value })}
              >
                {LABELS.filter((l) => l.key !== "all").map((l) => (
                  <option key={l.key} value={l.key}>{l.label}</option>
                ))}
              </select>

              <span className="prop-label">Owner</span>
              <input
                className="prop-control"
                value={selected.assignee || ""}
                onChange={(e) => patchTask(selected.id, { assignee: e.target.value })}
              />

              <span className="prop-label">Updated</span>
              <span className="prop-mono">
                {new Date(selected.updatedAt || selected.createdAt).toLocaleString()}
              </span>
            </div>

            <div className="payload-wrap">
              <button
                type="button"
                className="payload-toggle"
                onClick={() => setShowPayload((v) => !v)}
              >
                {showPayload ? "Hide" : "Inspect"} REST payload
              </button>
              {showPayload && (
                <pre className="payload-pre">
                  {`PATCH /api/tasks/${selected.id}\n` + JSON.stringify(selected, null, 2)}
                </pre>
              )}
            </div>
          </div>

          <div className="drawer-foot">
            {confirmDeleteId === selected.id ? (
              <div className="confirm-row">
                <span>Delete {selected.key}?</span>
                <button type="button" className="btn-ghost" onClick={() => setConfirmDeleteId(null)}>
                  Cancel
                </button>
                <button type="button" className="btn-danger" onClick={() => deleteTask(selected.id)}>
                  Confirm
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn-danger-ghost"
                onClick={() => setConfirmDeleteId(selected.id)}
              >
                Delete issue
              </button>
            )}
          </div>
        </aside>
      )}
    </div>
  );
}
