package com.shailender.taskflow;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * REST controller handling /api/health and /api/tasks CRUD requests from
 * frontend/src/components/TaskBoard.jsx.
 */
public class TaskController implements HttpHandler {
    private static final String ALLOWED_ORIGIN = System.getenv().getOrDefault("ALLOWED_ORIGIN", "*");
    private final TaskStore store;

    public TaskController(TaskStore store) {
        this.store = store;
    }

    @Override
    public void handle(HttpExchange exchange) throws IOException {
        addCorsHeaders(exchange);
        String method = exchange.getRequestMethod().toUpperCase();
        String path = exchange.getRequestURI().getPath();

        if ("OPTIONS".equals(method)) {
            exchange.sendResponseHeaders(204, -1);
            exchange.close();
            return;
        }

        try {
            if ("/api/health".equals(path) && "GET".equals(method)) {
                sendJson(exchange, 200, "{\"status\":\"ok\",\"controller\":\"TaskController.java\"}");
                return;
            }

            if ("/api/tasks".equals(path)) {
                if ("GET".equals(method)) {
                    handleList(exchange);
                    return;
                }
                if ("POST".equals(method)) {
                    handleCreate(exchange);
                    return;
                }
            }

            if (path.startsWith("/api/tasks/")) {
                String id = path.substring("/api/tasks/".length()).trim();
                if (id.isEmpty() || id.contains("/")) {
                    sendJson(exchange, 400, "{\"error\":\"Invalid task id\"}");
                    return;
                }
                if ("GET".equals(method)) {
                    handleGetOne(exchange, id);
                    return;
                }
                if ("PATCH".equals(method) || "PUT".equals(method)) {
                    handleUpdate(exchange, id);
                    return;
                }
                if ("DELETE".equals(method)) {
                    handleDelete(exchange, id);
                    return;
                }
            }

            sendJson(exchange, 404, "{\"error\":\"Route not found\"}");
        } catch (Exception ex) {
            sendJson(exchange, 500, "{\"error\":\"" + JsonUtil.escape(ex.getMessage()) + "\"}");
        }
    }

    private void handleList(HttpExchange exchange) throws IOException {
        List<Task> all = store.listAll();
        String body = all.stream().map(Task::toJson).collect(Collectors.joining(",", "[", "]"));
        sendJson(exchange, 200, body);
    }

    private void handleGetOne(HttpExchange exchange, String id) throws IOException {
        Task task = store.findById(id);
        if (task == null) {
            sendJson(exchange, 404, "{\"error\":\"Task not found\"}");
            return;
        }
        sendJson(exchange, 200, task.toJson());
    }

    private void handleCreate(HttpExchange exchange) throws IOException {
        Map<String, String> payload = JsonUtil.parseFlatObject(readBody(exchange));
        String title = payload.get("title");
        if (title == null || title.trim().isEmpty()) {
            sendJson(exchange, 400, "{\"error\":\"title is required\"}");
            return;
        }
        Task created = store.create(title, payload.get("status"), payload.get("priority"));
        sendJson(exchange, 201, created.toJson());
    }

    private void handleUpdate(HttpExchange exchange, String id) throws IOException {
        Map<String, String> payload = JsonUtil.parseFlatObject(readBody(exchange));
        String status = payload.get("status");
        if (status != null && !TaskStore.VALID_STATUSES.contains(status)) {
            sendJson(exchange, 400, "{\"error\":\"Invalid status\"}");
            return;
        }
        String priority = payload.get("priority");
        if (priority != null && !TaskStore.VALID_PRIORITIES.contains(priority)) {
            sendJson(exchange, 400, "{\"error\":\"Invalid priority\"}");
            return;
        }
        Task updated = store.update(id, payload.get("title"), status, priority);
        if (updated == null) {
            sendJson(exchange, 404, "{\"error\":\"Task not found\"}");
            return;
        }
        sendJson(exchange, 200, updated.toJson());
    }

    private void handleDelete(HttpExchange exchange, String id) throws IOException {
        if (!store.delete(id)) {
            sendJson(exchange, 404, "{\"error\":\"Task not found\"}");
            return;
        }
        sendJson(exchange, 200, "{\"deleted\":true,\"id\":\"" + JsonUtil.escape(id) + "\"}");
    }

    private void addCorsHeaders(HttpExchange exchange) {
        exchange.getResponseHeaders().set("Access-Control-Allow-Origin", ALLOWED_ORIGIN);
        exchange.getResponseHeaders().set("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS");
        exchange.getResponseHeaders().set("Access-Control-Allow-Headers", "Content-Type");
    }

    private String readBody(HttpExchange exchange) throws IOException {
        try (InputStream is = exchange.getRequestBody()) {
            return new String(is.readAllBytes(), StandardCharsets.UTF_8);
        }
    }

    private void sendJson(HttpExchange exchange, int statusCode, String json) throws IOException {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        exchange.sendResponseHeaders(statusCode, bytes.length);
        try (OutputStream os = exchange.getResponseBody()) {
            os.write(bytes);
        }
    }
}
