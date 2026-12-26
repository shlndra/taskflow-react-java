# TaskFlow — React + Java Full-Stack Task Board

A clean, zero-bloat full-stack task management app pairing a **Java HTTP REST API** (pure JDK, zero external JAR dependencies) with a **React 19 + Vite** frontend.

## Connected Files

| Layer | File | Role |
| --- | --- | --- |
| Java REST Controller | `backend/src/main/java/com/shailender/taskflow/TaskController.java` | Serves `GET /api/health`, `GET/POST /api/tasks`, `GET/PATCH/PUT/DELETE /api/tasks/{id}` with CORS |
| React Component | `frontend/src/components/TaskBoard.jsx` | Fetches, creates, cycles status, filters, and deletes tasks via `/api/tasks` |
| Supporting Java Classes | `TaskFlowServer.java`, `TaskStore.java`, `Task.java`, `JsonUtil.java` | HTTP server entrypoint, thread-safe repository, model, JSON escaping/parsing |

## Architecture

```mermaid
flowchart LR
  UI["React UI (TaskBoard.jsx)"] -- "fetch GET/POST/PATCH/DELETE /api/tasks" --> API["Java REST API (TaskController.java)"]
  API --> Store["TaskStore.java (ConcurrentHashMap)"]
  API --> JSON["JsonUtil.java & Task.java"]
```

## Run Locally

### 1. Start the Java Backend (JDK 21/25)
```bash
cd backend
mkdir -p out
javac -d out src/main/java/com/shailender/taskflow/*.java
java -cp out com.shailender.taskflow.TaskFlowServer
```
Server runs on `http://localhost:8080` (`GET /api/health`, `GET /api/tasks`).

### 2. Start the React Frontend (Vite proxies `/api` to `:8080`)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. The status pill displays **`Live: Connected to TaskController.java (/api/tasks)`**.

### Static Deployment Note (Vercel)
When the React frontend is deployed alone on Vercel without `VITE_API_URL` pointing to a hosted Java container (`backend/Dockerfile`), `TaskBoard.jsx` clearly displays **Static Preview Mode (`localStorage`)** so visitors can test the UI without broken network calls. Set `VITE_API_URL` to your deployed Java backend URL to connect live.

## Smoke Test (`curl`)
```bash
curl http://localhost:8080/api/health
curl http://localhost:8080/api/tasks
curl -X POST http://localhost:8080/api/tasks \
  -H "Content-Type: application/json" \
  -d '{"title":"Verify React + Java link","status":"todo","priority":"high"}'
```
