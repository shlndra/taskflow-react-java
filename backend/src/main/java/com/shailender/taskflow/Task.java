package com.shailender.taskflow;

import java.time.Instant;

/**
 * Engineering work item served by {@link TaskController}.
 */
public class Task {
    private final String id;
    private final String key;
    private String title;
    private String description;
    private String status;   // "todo" | "in_progress" | "in_review" | "done"
    private String priority; // "low" | "medium" | "high"
    private String label;    // "ml" | "inference" | "backend" | "eval" | "infra"
    private String assignee;
    private final String createdAt;
    private String updatedAt;

    public Task(
            String id,
            String key,
            String title,
            String description,
            String status,
            String priority,
            String label,
            String assignee,
            String createdAt,
            String updatedAt
    ) {
        String now = Instant.now().toString();
        this.id = id;
        this.key = key;
        this.title = title;
        this.description = description != null ? description : "";
        this.status = status;
        this.priority = priority;
        this.label = label;
        this.assignee = (assignee != null && !assignee.isBlank()) ? assignee.trim() : "Shailender";
        this.createdAt = createdAt != null ? createdAt : now;
        this.updatedAt = updatedAt != null ? updatedAt : this.createdAt;
    }

    public String getId() { return id; }
    public String getKey() { return key; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public String getStatus() { return status; }
    public String getPriority() { return priority; }
    public String getLabel() { return label; }
    public String getAssignee() { return assignee; }
    public String getCreatedAt() { return createdAt; }
    public String getUpdatedAt() { return updatedAt; }

    public void setTitle(String title) { this.title = title; touch(); }
    public void setDescription(String description) { this.description = description; touch(); }
    public void setStatus(String status) { this.status = status; touch(); }
    public void setPriority(String priority) { this.priority = priority; touch(); }
    public void setLabel(String label) { this.label = label; touch(); }
    public void setAssignee(String assignee) { this.assignee = assignee; touch(); }

    private void touch() {
        this.updatedAt = Instant.now().toString();
    }

    public String toJson() {
        return "{"
                + "\"id\":\"" + JsonUtil.escape(id) + "\","
                + "\"key\":\"" + JsonUtil.escape(key) + "\","
                + "\"title\":\"" + JsonUtil.escape(title) + "\","
                + "\"description\":\"" + JsonUtil.escape(description) + "\","
                + "\"status\":\"" + JsonUtil.escape(status) + "\","
                + "\"priority\":\"" + JsonUtil.escape(priority) + "\","
                + "\"label\":\"" + JsonUtil.escape(label) + "\","
                + "\"assignee\":\"" + JsonUtil.escape(assignee) + "\","
                + "\"createdAt\":\"" + JsonUtil.escape(createdAt) + "\","
                + "\"updatedAt\":\"" + JsonUtil.escape(updatedAt) + "\""
                + "}";
    }
}
