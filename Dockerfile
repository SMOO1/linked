# One image: Spring Boot serves both the API and the built frontend.
FROM node:22-alpine AS frontend
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ .
RUN npm run build

FROM maven:3.9-eclipse-temurin-21 AS backend
WORKDIR /app
COPY backend/pom.xml .
RUN mvn -q -B dependency:go-offline
COPY backend/src src
COPY --from=frontend /app/dist src/main/resources/static
RUN mvn -q -B package -DskipTests \
 && java -Djarmode=tools -jar target/linked.jar extract --destination target/run

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=backend /app/target/run/ .
# Leaves room for the JVM itself on a 512 MB server, and favours a quick start.
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=55 -XX:+UseSerialGC -XX:TieredStopAtLevel=1"
# Starts once and exits, saving the loaded classes so that real starts are faster.
RUN java -XX:ArchiveClassesAtExit=linked.jsa -Dspring.context.exit=onRefresh -jar linked.jar \
 && adduser -D -H linked
USER linked
EXPOSE 8080
HEALTHCHECK --interval=5s --timeout=3s --start-period=60s --retries=10 \
  CMD wget -qO- "http://127.0.0.1:${PORT:-8080}/actuator/health" || exit 1
ENTRYPOINT ["java", "-XX:SharedArchiveFile=linked.jsa", "-jar", "linked.jar"]
