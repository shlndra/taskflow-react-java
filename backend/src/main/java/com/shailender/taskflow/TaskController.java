package com.shailender.taskflow;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * REST controller for /api/health, /api/metrics, and /api/tasks CRUD endpoints.
 * Consumed by frontend/src/components/TaskBoard.jsx.
 */
public class TaskController implements HttpHandler {
    private static final String ALLOWED_ORIGIN = System.getenv().getOrDefault("ALLOWED_ORIGIN", "*");
    private final TaskStore store;

    public TaskController(TaskStore store) {
        this.store = store;
    }

    @Override
    public void handle(HttpExchange exchange) throws IOException {
        long startNs = System.nanoTime();
        addCorsHeaders(exchange);
        String method = exchange.getRequestMethod().toUpperCase();
        String path = exchange.getRequestURI().getPath();

        if ("OPTIONS".equals(method)) {
            exchange.sendResponseHeaders(204, -1);
            exchange.close();
            return;
        }

        try {
            if ("/api/health".equals(path) && ("GET".equals(method) || "HEAD".equals(method))) {
                if ("HEAD".equals(method)) {
                    exchange.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
                    exchange.sendResponseHeaders(200, -1);
                    exchange.close();
                } else {
                    sendJson(exchange, startNs, 200, "{\"status\":\"ok\",\"service\":\"taskflow-api\"}");
                }
                return;
            }

            if ("/api/metrics".equals(path) && "GET".equals(method)) {
                Map<String, Integer> m = store.metrics();
                String json = m.entrySet().stream()
                        .map(e -> "\"" + e.getKey() + "\":" + e.getValue())
                        .collect(Collectors.joining(",", "{", "}"));
                sendJson(exchange, startNs, 200, json);
                return;
            }

            if ("/api/tasks".equals(path)) {
                if ("GET".equals(method)) {
                    Map<String, String> q = parseQuery(exchange.getRequestURI().getRawQuery());
                    handleList(exchange, startNs, q.get("status"), q.get("label"), q.get("q"));
                    return;
                }
                if ("POST".equals(method)) {
                    handleCreate(exchange, startNs);
                    return;
                }
            }

            if (path.startsWith("/api/tasks/")) {
                String id = path.substring("/api/tasks/".length()).trim();
                if (id.isEmpty() || id.contains("/")) {
                    sendJson(exchange, startNs, 400, "{\"error\":\"Invalid task id\"}");
                    return;
                }
                if ("GET".equals(method)) {
                    handleGetOne(exchange, startNs, id);
                    return;
                }
                if ("PATCH".equals(method) || "PUT".equals(method)) {
                    handleUpdate(exchange, startNs, id);
                    return;
                }
                if ("DELETE".equals(method)) {
                    handleDelete(exchange, startNs, id);
                    return;
                }
            }

            sendJson(exchange, startNs, 404, "{\"error\":\"Route not found\"}");
        } catch (Exception ex) {
            sendJson(exchange, startNs, 500, "{\"error\":\"" + JsonUtil.escape(ex.getMessage()) + "\"}");
        }
    }

    private void handleList(
            HttpExchange exchange, long startNs, String status, String label, String q
    ) throws IOException {
        List<Task> rows = store.listFiltered(status, label, q);
        String body = rows.stream().map(Task::toJson).collect(Collectors.joining(",", "[", "]"));
        sendJson(exchange, startNs, 200, body);
    }

    private void handleGetOne(HttpExchange exchange, long startNs, String id) throws IOException {
        Task task = store.findById(id);
        if (task == null) {
            sendJson(exchange, startNs, 404, "{\"error\":\"Task not found\"}");
            return;
        }
        sendJson(exchange, startNs, 200, task.toJson());
    }

    private void handleCreate(HttpExchange exchange, long startNs) throws IOException {
        Map<String, String> payload = JsonUtil.parseFlatObject(readBody(exchange));
        String title = payload.get("title");
        if (title == null || title.trim().isEmpty()) {
            sendJson(exchange, startNs, 400, "{\"error\":\"title is required\"}");
            return;
        }
        Task created = store.create(
                title,
                payload.get("description"),
                payload.get("status"),
                payload.get("priority"),
                payload.get("label"),
                payload.get("assignee")
        );
        sendJson(exchange, startNs, 201, created.toJson());
    }

    private void handleUpdate(HttpExchange exchange, long startNs, String id) throws IOException {
        Map<String, String> payload = JsonUtil.parseFlatObject(readBody(exchange));
        String status = payload.get("status");
        if (status != null && !TaskStore.VALID_STATUSES.contains(status)) {
            sendJson(exchange, startNs, 400, "{\"error\":\"Invalid status\"}");
            return;
        }
        String priority = payload.get("priority");
        if (priority != null && !TaskStore.VALID_PRIORITIES.contains(priority)) {
            sendJson(exchange, startNs, 400, "{\"error\":\"Invalid priority\"}");
            return;
        }
        String label = payload.get("label");
        if (label != null && !TaskStore.VALID_LABELS.contains(label)) {
            sendJson(exchange, startNs, 400, "{\"error\":\"Invalid label\"}");
            return;
        }
        Task updated = store.update(
                id,
                payload.get("title"),
                payload.get("description"),
                status,
                priority,
                label,
                payload.get("assignee")
        );
        if (updated == null) {
            sendJson(exchange, startNs, 404, "{\"error\":\"Task not found\"}");
            return;
        }
        sendJson(exchange, startNs, 200, updated.toJson());
    }

    private void handleDelete(HttpExchange exchange, long startNs, String id) throws IOException {
        if (!store.delete(id)) {
            sendJson(exchange, startNs, 404, "{\"error\":\"Task not found\"}");
            return;
        }
        sendJson(exchange, startNs, 200, "{\"deleted\":true,\"id\":\"" + JsonUtil.escape(id) + "\"}");
    }

    private Map<String, String> parseQuery(String rawQuery) {
        Map<String, String> params = new HashMap<>();
        if (rawQuery == null || rawQuery.isBlank()) return params;
        for (String pair : rawQuery.split("&")) {
            int idx = pair.indexOf('=');
            if (idx > 0) {
                String k = URLDecoder.decode(pair.substring(0, idx), StandardCharsets.UTF_8);
                String v = URLDecoder.decode(pair.substring(idx + 1), StandardCharsets.UTF_8);
                params.put(k, v);
            }
        }
        return params;
    }

    private void addCorsHeaders(HttpExchange exchange) {
        exchange.getResponseHeaders().set("Access-Control-Allow-Origin", ALLOWED_ORIGIN);
        exchange.getResponseHeaders().set("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS");
        exchange.getResponseHeaders().set("Access-Control-Allow-Headers", "Content-Type");
        exchange.getResponseHeaders().set("Access-Control-Expose-Headers", "X-Response-Time-Ms");
    }

    private String readBody(HttpExchange exchange) throws IOException {
        try (InputStream is = exchange.getRequestBody()) {
            return new String(is.readAllBytes(), StandardCharsets.UTF_8);
        }
    }

    private void sendJson(HttpExchange exchange, long startNs, int statusCode, String json) throws IOException {
        double ms = (System.nanoTime() - startNs) / 1_000_000.0;
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        exchange.getResponseHeaders().set("X-Response-Time-Ms", String.format("%.2f", ms));
        exchange.sendResponseHeaders(statusCode, bytes.length);
        try (OutputStream os = exchange.getResponseBody()) {
            os.write(bytes);
        }
    }
}
