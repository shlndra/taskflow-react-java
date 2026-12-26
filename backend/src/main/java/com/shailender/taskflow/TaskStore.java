package com.shailender.taskflow;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.Collectors;

/**
 * Thread-safe task repository with lightweight JSON file persistence.
 */
public class TaskStore {
    public static final Set<String> VALID_STATUSES = Set.of("todo", "in_progress", "in_review", "done");
    public static final Set<String> VALID_PRIORITIES = Set.of("low", "medium", "high");
    public static final Set<String> VALID_LABELS = Set.of("ml", "inference", "backend", "eval", "infra");

    private final ConcurrentHashMap<String, Task> tasks = new ConcurrentHashMap<>();
    private final AtomicInteger seq = new AtomicInteger(100);
    private final Path storagePath;

    public TaskStore() {
        this(Paths.get(System.getenv().getOrDefault("DATA_FILE", "data/tasks.json")));
    }

    public TaskStore(Path storagePath) {
        this.storagePath = storagePath;
        if (!loadFromDisk()) {
            seed();
            persistToDisk();
        }
    }

    private void seed() {
        createInternal("TF-101",
                "Enforce strict JSON schema validation on tool-call arguments",
                "Reject malformed model outputs before dispatching downstream handlers; return structured retry hints.",
                "in_review", "high", "inference", "Shailender", "2026-12-24T09:20:00Z");
        createInternal("TF-102",
                "Benchmark sliding-window chunk overlap for clause recall",
                "Compare 64, 128, and 192 token overlaps on 200 annotated legal paragraphs and track recall@5.",
                "todo", "low", "eval", "Shailender", "2026-12-24T11:05:00Z");
        createInternal("TF-103",
                "Fix idempotency check on duplicate invoice PDF ingestion",
                "Hash normalized text + vendor ID before insert to prevent duplicate ledger entries during retries.",
                "done", "high", "backend", "Shailender", "2026-12-24T14:40:00Z");
        createInternal("TF-104",
                "Instrument p95 endpoint timings and structured JSON request logs",
                "Emit method, route, status code, and duration_ms per request to simplify tail-latency debugging.",
                "todo", "medium", "infra", "Shailender", "2026-12-25T08:15:00Z");
        createInternal("TF-105",
                "Cap token budget per extraction pass in document parser",
                "Truncate low-entropy boilerplate sections before invoking the fallback LLM endpoint.",
                "in_progress", "medium", "inference", "Shailender", "2026-12-25T13:30:00Z");
        createInternal("TF-106",
                "Backfill macro-F1 confusion matrices across 90 experiment runs",
                "Export per-class precision/recall tables and Friedman/Nemenyi significance summaries.",
                "done", "medium", "ml", "Shailender", "2026-12-25T18:10:00Z");
        createInternal("TF-107",
                "Add exponential backoff and dead-letter queue for webhook retries",
                "Retry 5xx/timeout deliveries up to 4 times with jitter before quarantining payloads.",
                "todo", "high", "backend", "Shailender", "2026-12-26T06:45:00Z");
        createInternal("TF-108",
                "Evaluate quantized reranker latency on 500-query holdout",
                "Measure cold-start memory, p50/p95 latency, and MRR@10 delta against the fp32 baseline.",
                "in_progress", "high", "eval", "Shailender", "2026-12-26T09:15:00Z");
        seq.set(108);
    }

    private void createInternal(
            String key, String title, String description,
            String status, String priority, String label, String assignee, String createdAt
    ) {
        String id = UUID.randomUUID().toString().substring(0, 8);
        tasks.put(id, new Task(id, key, title, description, status, priority, label, assignee, createdAt, createdAt));
    }

    public List<Task> listFiltered(String statusFilter, String labelFilter, String query) {
        String q = query != null ? query.trim().toLowerCase(Locale.ROOT) : "";
        return tasks.values().stream()
                .filter(t -> statusFilter == null || statusFilter.isBlank() || t.getStatus().equals(statusFilter))
                .filter(t -> labelFilter == null || labelFilter.isBlank() || t.getLabel().equals(labelFilter))
                .filter(t -> q.isEmpty()
                        || t.getTitle().toLowerCase(Locale.ROOT).contains(q)
                        || t.getKey().toLowerCase(Locale.ROOT).contains(q)
                        || t.getDescription().toLowerCase(Locale.ROOT).contains(q)
                        || t.getLabel().toLowerCase(Locale.ROOT).contains(q))
                .sorted(Comparator.comparing(Task::getCreatedAt).reversed())
                .collect(Collectors.toList());
    }

    public Task findById(String id) {
        return tasks.get(id);
    }

    public synchronized Task create(
            String title, String description, String status, String priority, String label, String assignee
    ) {
        String cleanStatus = (status != null && VALID_STATUSES.contains(status)) ? status : "todo";
        String cleanPriority = (priority != null && VALID_PRIORITIES.contains(priority)) ? priority : "medium";
        String cleanLabel = (label != null && VALID_LABELS.contains(label)) ? label : "backend";
        String id = UUID.randomUUID().toString().substring(0, 8);
        String key = "TF-" + seq.incrementAndGet();
        String now = Instant.now().toString();
        Task task = new Task(id, key, title.trim(), description, cleanStatus, cleanPriority, cleanLabel, assignee, now, now);
        tasks.put(id, task);
        persistToDisk();
        return task;
    }

    public synchronized Task update(
            String id, String title, String description, String status, String priority, String label, String assignee
    ) {
        Task existing = tasks.get(id);
        if (existing == null) return null;
        if (title != null && !title.trim().isEmpty()) existing.setTitle(title.trim());
        if (description != null) existing.setDescription(description);
        if (status != null && VALID_STATUSES.contains(status)) existing.setStatus(status);
        if (priority != null && VALID_PRIORITIES.contains(priority)) existing.setPriority(priority);
        if (label != null && VALID_LABELS.contains(label)) existing.setLabel(label);
        if (assignee != null && !assignee.trim().isEmpty()) existing.setAssignee(assignee.trim());
        persistToDisk();
        return existing;
    }

    public synchronized boolean delete(String id) {
        boolean removed = tasks.remove(id) != null;
        if (removed) persistToDisk();
        return removed;
    }

    public Map<String, Integer> metrics() {
        Map<String, Integer> m = new LinkedHashMap<>();
        int todo = 0, inProgress = 0, inReview = 0, done = 0;
        for (Task t : tasks.values()) {
            switch (t.getStatus()) {
                case "todo" -> todo++;
                case "in_progress" -> inProgress++;
                case "in_review" -> inReview++;
                case "done" -> done++;
                default -> {}
            }
        }
        m.put("total", tasks.size());
        m.put("todo", todo);
        m.put("in_progress", inProgress);
        m.put("in_review", inReview);
        m.put("done", done);
        return m;
    }

    private boolean loadFromDisk() {
        if (!Files.exists(storagePath)) return false;
        try {
            String raw = Files.readString(storagePath, StandardCharsets.UTF_8);
            List<Map<String, String>> items = JsonUtil.parseFlatArray(raw);
            if (items.isEmpty()) return false;
            int maxSeq = 100;
            for (Map<String, String> row : items) {
                String id = row.get("id");
                String title = row.get("title");
                if (id == null || title == null) continue;
                String key = row.getOrDefault("key", "TF-" + (maxSeq + 1));
                if (key.startsWith("TF-")) {
                    try {
                        maxSeq = Math.max(maxSeq, Integer.parseInt(key.substring(3)));
                    } catch (NumberFormatException ignored) {}
                }
                Task t = new Task(
                        id,
                        key,
                        title,
                        row.getOrDefault("description", ""),
                        VALID_STATUSES.contains(row.get("status")) ? row.get("status") : "todo",
                        VALID_PRIORITIES.contains(row.get("priority")) ? row.get("priority") : "medium",
                        VALID_LABELS.contains(row.get("label")) ? row.get("label") : "backend",
                        row.getOrDefault("assignee", "Shailender"),
                        row.get("createdAt"),
                        row.get("updatedAt")
                );
                tasks.put(id, t);
            }
            seq.set(maxSeq);
            return !tasks.isEmpty();
        } catch (IOException ignored) {
            return false;
        }
    }

    private void persistToDisk() {
        try {
            Path parent = storagePath.getParent();
            if (parent != null) Files.createDirectories(parent);
            List<Task> ordered = new ArrayList<>(tasks.values());
            ordered.sort(Comparator.comparing(Task::getCreatedAt).reversed());
            String json = ordered.stream().map(Task::toJson).collect(Collectors.joining(",\n", "[\n", "\n]\n"));
            Files.writeString(storagePath, json, StandardCharsets.UTF_8);
        } catch (IOException ignored) {
            // keep serving from memory if filesystem is read-only
        }
    }
}
