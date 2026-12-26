FROM eclipse-temurin:21-jdk-alpine
WORKDIR /app
COPY src ./src
RUN mkdir -p out && javac -d out src/main/java/com/shailender/taskflow/*.java
ENV PORT=8080
EXPOSE 8080
CMD ["java", "-cp", "out", "com.shailender.taskflow.TaskFlowServer"]
