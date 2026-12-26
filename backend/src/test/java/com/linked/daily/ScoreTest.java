package com.linked.daily;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** score.test.ts checks the same values, so the two formulas can't drift apart. */
class ScoreTest {

    @Test
    void usesClicksAndTime() {
        assertThat(Score.of(1, 0)).isEqualTo(new Score(600, 400));
        assertThat(Score.of(4, 180)).isEqualTo(new Score(368, 200));
        assertThat(Score.of(10, 600)).isEqualTo(new Score(139, 40));
    }
}
