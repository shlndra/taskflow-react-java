# TaskFlow

Lightweight engineering issue tracker built with a **zero-dependency Java HTTP REST API** (`com.sun.net.httpserver.HttpServer`) and a **React 19 + Vite** workspace featuring Kanban drag-and-drop, list view, filtering, keyboard shortcuts, and a live request inspector.

## Key Files

- **`backend/src/main/java/com/shailender/taskflow/TaskController.java`** — REST handler for `/api/health`, `/api/metrics`, and `/api/tasks` CRUD with CORS, query filtering (`status`, `label`, `q`), validation, and `X-Response-Time-Ms` headers.
- **`backend/src/main/java/com/shailender/taskflow/TaskStore.java`** — Thread-safe repository (`ConcurrentHashMap`) with JSON disk persistence (`data/tasks.json`).
- **`frontend/src/components/TaskBoard.jsx`** — Board and list views, drag-and-drop transitions, slide-over issue inspector, keyboard shortcuts (`C`, `/`, `B`, `Esc`), and direct `fetch()` integration against `TaskController.java`.

## Local Development

Start the Java API (JDK 21/25):

```bash
cd backend
mkdir -p out
javac -d out src/main/java/com/shailender/taskflow/*.java
java -cp out com.shailender.taskflow.TaskFlowServer
```

Start the React frontend (Vite proxies `/api` to `http://localhost:8080`):

```bash
cd frontend
npm install
npm run dev
```

## API

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service status check |
| `GET` | `/api/metrics` | Issue counts grouped by status |
| `GET` | `/api/tasks?status=&label=&q=` | List / filter issues |
| `POST` | `/api/tasks` | Create issue (auto-assigns `TF-xxx` key) |
| `PATCH` | `/api/tasks/{id}` | Update fields (`title`, `description`, `status`, `priority`, `label`, `assignee`) |
| `DELETE` | `/api/tasks/{id}` | Remove issue |

```bash
curl -s http://localhost:8080/api/metrics
curl -s "http://localhost:8080/api/tasks?label=eval"
```

## Deployment

- **Frontend (Vercel):** Deployed from `frontend/` — automatically falls back to `localStorage` (`local store` indicator) when `VITE_API_URL` is not configured.
- **Backend (Docker):** Build and run `backend/Dockerfile`, then set `VITE_API_URL` on Vercel to point to the running Java service.
