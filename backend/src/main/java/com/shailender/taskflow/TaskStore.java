package com.shailender.taskflow;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Thread-safe repository backing TaskController with realistic initial seed tasks.
 */
public class TaskStore {
    public static final Set<String> VALID_STATUSES = Set.of("todo", "in_progress", "done");
    public static final Set<String> VALID_PRIORITIES = Set.of("low", "medium", "high");

    private final ConcurrentHashMap<String, Task> tasks = new ConcurrentHashMap<>();

    public TaskStore() {
        seed();
    }

    private void seed() {
        create("Design REST contract between TaskController.java and TaskBoard.jsx", "done", "high");
        create("Add CORS preflight handling and status validation in Java API", "in_progress", "high");
        create("Write responsive React task filters and priority indicators", "todo", "medium");
        create("Containerize Java backend for one-click deployment", "todo", "low");
    }

    public List<Task> listAll() {
        List<Task> list = new ArrayList<>(tasks.values());
        list.sort(Comparator.comparing(Task::getCreatedAt).reversed());
        return list;
    }

    public Task findById(String id) {
        return tasks.get(id);
    }

    public Task create(String title, String status, String priority) {
        String cleanStatus = (status != null && VALID_STATUSES.contains(status)) ? status : "todo";
        String cleanPriority = (priority != null && VALID_PRIORITIES.contains(priority)) ? priority : "medium";
        String id = UUID.randomUUID().toString().substring(0, 8);
        Task task = new Task(id, title.trim(), cleanStatus, cleanPriority, Instant.now().toString());
        tasks.put(id, task);
        return task;
    }

    public Task update(String id, String title, String status, String priority) {
        Task existing = tasks.get(id);
        if (existing == null) return null;
        if (title != null && !title.trim().isEmpty()) {
            existing.setTitle(title.trim());
        }
        if (status != null && VALID_STATUSES.contains(status)) {
            existing.setStatus(status);
        }
        if (priority != null && VALID_PRIORITIES.contains(priority)) {
            existing.setPriority(priority);
        }
        return existing;
    }

    public boolean delete(String id) {
        return tasks.remove(id) != null;
    }
}
