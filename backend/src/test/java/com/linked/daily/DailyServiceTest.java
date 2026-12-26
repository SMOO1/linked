package com.linked.daily;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

import com.linked.wiki.Article;
import com.linked.wiki.Topic;
import com.linked.wiki.WikiClient;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.web.server.ResponseStatusException;

@SpringBootTest
class DailyServiceTest {

    /** Start links to A, A links to B and (through a redirect) the target, B links to the target. */
    private static final Map<String, Article> PAGES = Map.of(
            "A", new Article("A", "", Set.of("B", "Target redirect")),
            "B", new Article("B", "", Set.of("Target")));

    @MockitoBean
    WikiClient wiki;

    @Autowired
    DailyService daily;

    @Autowired
    JdbcClient db;

    private int number;

    @BeforeEach
    void setUp() {
        db.sql("delete from daily_play").update();
        db.sql("delete from daily_puzzle").update();
        when(wiki.topic(anyString())).thenAnswer(call -> new Topic(call.getArgument(0), null, null, null));
        when(wiki.article(anyString())).thenAnswer(call -> {
            String title = call.getArgument(0);
            if (title.startsWith("Target")) {
                return new Article("Target", "", Set.of("A"));
            }
            return PAGES.getOrDefault(title, new Article(title, "", Set.of("A")));
        });
        number = daily.today().number();
        db.sql("update daily_puzzle set start_title = 'Start', target_title = 'Target'").update();
    }

    private Standing play(boolean gaveUp, String... moves) {
        UUID player = UUID.randomUUID();
        daily.start(number, player);
        return daily.finish(number, player, Arrays.asList(moves), gaveUp);
    }

    @Test
    void puzzleStaysTheSameAllDay() {
        assertThat(daily.today()).isEqualTo(new DailyPuzzle(number, "Start", "Target"));
    }

    @Test
    void firstPlayerHasNobodyToBeat() {
        Standing first = play(false, "A", "Target redirect");

        assertThat(first.route()).containsExactly("Start", "A", "Target");
        assertThat(first.clicks()).isEqualTo(2);
        assertThat(first.players()).isEqualTo(1);
        assertThat(first.beat()).isNull();
    }

    @Test
    void comparesWithEveryoneElse() {
        play(false, "A", "Target redirect");
        play(false, "A", null, "A", "Target redirect");
        play(true, "A");
        play(true);
        Standing mine = play(false, "A", "B", "Target");

        assertThat(mine.players()).isEqualTo(5);
        assertThat(mine.playersGaveUp()).isEqualTo(2);
        assertThat(mine.beat()).isEqualTo(75);
        assertThat(mine.tied()).isZero();
        assertThat(mine.average()).isEqualTo(3.0);
        assertThat(mine.counts()).containsExactly(
                new Standing.Count(2, 1), new Standing.Count(3, 1), new Standing.Count(4, 1));
    }

    @Test
    void onlyTheFirstAttemptCounts() {
        UUID player = UUID.randomUUID();
        daily.start(number, player);
        daily.finish(number, player, List.of("A", "B", "Target"), false);
        daily.start(number, player);

        assertThat(daily.finish(number, player, List.of("A", "Target redirect"), false).clicks()).isEqualTo(3);
    }

    @Test
    void rejectsMadeUpRoutes() {
        assertThatThrownBy(() -> play(false, "Target")).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> play(false, "A")).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> play(false, (String) null)).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> play(true, "A", "Target redirect")).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> daily.finish(number, UUID.randomUUID(), List.of("A", "Target redirect"), false))
                .isInstanceOf(ResponseStatusException.class);
    }
}
