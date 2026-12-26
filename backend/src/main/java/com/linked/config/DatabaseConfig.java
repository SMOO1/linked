package com.linked.config;

import com.zaxxer.hikari.HikariDataSource;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class DatabaseConfig {

    private static final Logger log = LoggerFactory.getLogger(DatabaseConfig.class);

    record Connection(String jdbcUrl, String user, String password) {
    }

    @Bean
    HikariDataSource dataSource(@Value("${database.url}") String url) {
        HikariDataSource source = new HikariDataSource();
        if (url.isBlank()) {
            log.warn("DATABASE_URL isn't set. Daily results are kept in memory and lost on restart.");
            source.setJdbcUrl("jdbc:h2:mem:linked;MODE=PostgreSQL;DB_CLOSE_DELAY=-1");
            source.setUsername("sa");
            source.setPassword("");
            return source;
        }
        Connection connection = parse(url);
        source.setJdbcUrl(connection.jdbcUrl());
        source.setUsername(connection.user());
        source.setPassword(connection.password());
        source.setMaximumPoolSize(5);
        // Close idle connections so a scale-to-zero database can go to sleep.
        source.setMinimumIdle(0);
        source.setIdleTimeout(60_000);
        return source;
    }

    /** Hosts give postgresql://user:password@host/name?sslmode=require. JDBC wants the login separately. */
    static Connection parse(String url) {
        URI uri = URI.create(url.strip());
        String[] login = uri.getRawUserInfo() == null ? new String[0] : uri.getRawUserInfo().split(":", 2);
        StringBuilder jdbc = new StringBuilder("jdbc:postgresql://").append(directHost(uri.getHost()));
        if (uri.getPort() != -1) {
            jdbc.append(':').append(uri.getPort());
        }
        jdbc.append(uri.getRawPath());
        if (uri.getRawQuery() != null) {
            for (String parameter : uri.getRawQuery().split("&")) {
                // The only libpq option hosts add that the Java driver spells the same way.
                if (parameter.startsWith("sslmode=")) {
                    jdbc.append('?').append(parameter);
                }
            }
        }
        return new Connection(jdbc.toString(),
                login.length > 0 ? decode(login[0]) : "", login.length > 1 ? decode(login[1]) : "");
    }

    /**
     * Neon's default address goes through a transaction pooler, which breaks the lock Flyway holds while
     * it creates tables. We keep our own small pool, so connect to the database directly.
     */
    private static String directHost(String host) {
        return host.endsWith(".neon.tech") ? host.replaceFirst("-pooler\\.", ".") : host;
    }

    private static String decode(String value) {
        return URLDecoder.decode(value.replace("+", "%2B"), StandardCharsets.UTF_8);
    }
}
