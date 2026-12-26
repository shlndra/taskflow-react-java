package com.shailender.taskflow;

import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.util.concurrent.Executors;

/**
 * Entry point launching the TaskFlow Java HTTP server on PORT (default 8080).
 */
public class TaskFlowServer {
    public static void main(String[] args) throws IOException {
        int port = Integer.parseInt(System.getenv().getOrDefault("PORT", "8080"));
        TaskStore store = new TaskStore();
        TaskController controller = new TaskController(store);

        HttpServer server = HttpServer.create(new InetSocketAddress(port), 0);
        server.createContext("/api", controller);
        server.setExecutor(Executors.newFixedThreadPool(8));
        server.start();
        System.out.println("TaskFlow Java API listening on http://localhost:" + port + "/api/tasks");
    }
}
