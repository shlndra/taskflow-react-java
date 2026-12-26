package com.shailender.taskflow;

import java.time.Instant;

/**
 * Immutable-style task record persisted by TaskStore and exposed by TaskController.
 */
public class Task {
    private final String id;
    private String title;
    private String status;   // "todo" | "in_progress" | "done"
    private String priority; // "low" | "medium" | "high"
    private final String createdAt;

    public Task(String id, String title, String status, String priority, String createdAt) {
        this.id = id;
        this.title = title;
        this.status = status;
        this.priority = priority;
        this.createdAt = createdAt != null ? createdAt : Instant.now().toString();
    }

    public String getId() { return id; }
    public String getTitle() { return title; }
    public String getStatus() { return status; }
    public String getPriority() { return priority; }
    public String getCreatedAt() { return createdAt; }

    public void setTitle(String title) { this.title = title; }
    public void setStatus(String status) { this.status = status; }
    public void setPriority(String priority) { this.priority = priority; }

    public String toJson() {
        return "{"
                + "\"id\":\"" + JsonUtil.escape(id) + "\","
                + "\"title\":\"" + JsonUtil.escape(title) + "\","
                + "\"status\":\"" + JsonUtil.escape(status) + "\","
                + "\"priority\":\"" + JsonUtil.escape(priority) + "\","
                + "\"createdAt\":\"" + JsonUtil.escape(createdAt) + "\""
                + "}";
    }
}
