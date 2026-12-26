package com.linked.game;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import java.util.Random;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;

class TopicPoolTest {

    private final TopicPool pool = new TopicPool();

    @Test
    void titlesAreUnique() {
        assertThat(pool.entries()).extracting(TopicPool.Entry::title).doesNotHaveDuplicates();
    }

    @Test
    void pairsComeFromDifferentCategories() {
        Map<String, String> categoryOf = pool.entries().stream()
                .collect(Collectors.toMap(TopicPool.Entry::title, TopicPool.Entry::category));
        Random random = new Random(1);
        for (int i = 0; i < 500; i++) {
            TopicPool.Pair pair = pool.randomPair(random);
            assertThat(categoryOf.get(pair.start())).isNotEqualTo(categoryOf.get(pair.target()));
        }
    }
}
