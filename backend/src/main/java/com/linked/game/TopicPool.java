package com.linked.game;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.random.RandomGenerator;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

/** Well-known topics to draw from: a random Wikipedia page is usually a village nobody has heard of. */
@Component
public class TopicPool {

    record Entry(String category, String title) {
    }

    public record Pair(String start, String target) {
    }

    private final List<Entry> entries;

    public TopicPool() {
        try {
            entries = new ClassPathResource("topics.txt").getContentAsString(StandardCharsets.UTF_8).lines()
                    .map(String::strip)
                    .filter(line -> !line.isEmpty() && !line.startsWith("#"))
                    .map(line -> line.split("\\|", 2))
                    .map(parts -> new Entry(parts[0], parts[1]))
                    .toList();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    List<Entry> entries() {
        return entries;
    }

    /** Two topics from different categories, so the pair is never trivially related. */
    public Pair randomPair(RandomGenerator random) {
        Entry start = entries.get(random.nextInt(entries.size()));
        List<Entry> others = entries.stream().filter(e -> !e.category().equals(start.category())).toList();
        return new Pair(start.title(), others.get(random.nextInt(others.size())).title());
    }
}
