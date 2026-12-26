package com.linked.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class DatabaseConfigTest {

    @Test
    void readsTheUrlHostsGiveYou() {
        var c = DatabaseConfig.parse(
                "postgresql://sasha:p%40ss+1@ep-cool.neon.tech/linked?sslmode=require&channel_binding=require");

        assertThat(c.jdbcUrl()).isEqualTo("jdbc:postgresql://ep-cool.neon.tech/linked?sslmode=require");
        assertThat(c.user()).isEqualTo("sasha");
        assertThat(c.password()).isEqualTo("p@ss+1");
    }

    @Test
    void skipsNeonsPooler() {
        assertThat(DatabaseConfig.parse("postgresql://a:b@ep-cool-123-pooler.us-east-1.aws.neon.tech/neondb").jdbcUrl())
                .isEqualTo("jdbc:postgresql://ep-cool-123.us-east-1.aws.neon.tech/neondb");
    }

    @Test
    void keepsThePort() {
        assertThat(DatabaseConfig.parse("postgres://a:b@db:5433/linked").jdbcUrl())
                .isEqualTo("jdbc:postgresql://db:5433/linked");
    }
}
