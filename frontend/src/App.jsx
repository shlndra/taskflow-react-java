import TaskBoard from "./components/TaskBoard.jsx";

export default function App() {
  return (
    <main className="page">
      <header className="hero">
        <span className="badge">React 19 + Java HTTP REST API</span>
        <h1>TaskFlow</h1>
        <p className="subtitle">
          Minimal full-stack task board connecting{" "}
          <code>frontend/src/components/TaskBoard.jsx</code> directly to{" "}
          <code>backend/src/main/java/com/shailender/taskflow/TaskController.java</code>.
        </p>
      </header>
      <TaskBoard />
    </main>
  );
}
