package com.linked.daily;

import com.linked.game.TopicPool;
import com.linked.wiki.WikiClient;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.Random;
import java.util.Set;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class DailyService {

    /** Days before a topic can come up again. */
    private static final int REST_DAYS = 45;
    private static final int MAX_TRIES = 20;

    private final DailyRepository repository;
    private final RouteChecker checker;
    private final TopicPool pool;
    private final WikiClient wiki;
    private final ZoneId zone;
    private final LocalDate firstDay;

    DailyService(DailyRepository repository, RouteChecker checker, TopicPool pool, WikiClient wiki,
            @Value("${daily.time-zone}") String zone, @Value("${daily.first-day}") String firstDay) {
        this.repository = repository;
        this.checker = checker;
        this.pool = pool;
        this.wiki = wiki;
        this.zone = ZoneId.of(zone);
        this.firstDay = LocalDate.parse(firstDay);
    }

    public DailyPuzzle today() {
        int number = (int) ChronoUnit.DAYS.between(firstDay, LocalDate.now(zone)) + 1;
        return repository.puzzle(number).orElseGet(() -> repository.save(choose(number)));
    }

    /** When the next puzzle appears. */
    public OffsetDateTime nextAt() {
        return LocalDate.now(zone).plusDays(1).atStartOfDay(zone).toOffsetDateTime();
    }

    /** Seconds since this player started, or null if they haven't. */
    public Long elapsed(int number, UUID player) {
        return repository.play(number, player)
                .map(play -> ChronoUnit.SECONDS.between(play.startedAt(), OffsetDateTime.now()))
                .orElse(null);
    }

    /** Starts the player's one attempt, or returns to it, and gives the seconds already spent. */
    public long start(int number, UUID player) {
        if (number != today().number()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A new puzzle is out. Reload the page to play it.");
        }
        repository.start(number, player, OffsetDateTime.now());
        return elapsed(number, player);
    }

    public Standing finish(int number, UUID player, List<String> moves, boolean gaveUp) {
        DailyPuzzle puzzle = repository.puzzle(number).orElseThrow(DailyService::notStarted);
        Play play = repository.play(number, player).orElseThrow(DailyService::notStarted);
        if (!play.finished()) {
            List<String> route = checker.replay(puzzle, moves, gaveUp);
            OffsetDateTime now = OffsetDateTime.now();
            int seconds = (int) ChronoUnit.SECONDS.between(play.startedAt(), now);
            Score score = gaveUp ? null : Score.of(route.size() - 1, seconds);
            repository.finish(number, player, now, seconds, score, route);
        }
        return standing(number, player).orElseThrow();
    }

    /** Empty until the player finishes. */
    public Optional<Standing> standing(int number, UUID player) {
        return repository.play(number, player)
                .filter(Play::finished)
                .map(play -> {
                    Score score = play.gaveUp() ? null : Score.of(play.clicks(), play.seconds());
                    return Standing.of(number, play, score,
                            repository.totals(number, score == null ? 0 : score.total()));
                });
    }

    private DailyPuzzle choose(int number) {
        Set<String> recent = repository.recentTitles(number, REST_DAYS);
        Random random = new Random(number * 7919L);
        DailyPuzzle puzzle = null;
        for (int i = 0; i < MAX_TRIES; i++) {
            TopicPool.Pair pair = pool.randomPair(random);
            var start = wiki.article(pair.start());
            String target = wiki.topic(pair.target()).title();
            puzzle = new DailyPuzzle(number, start.title(), target);
            boolean oneClick = start.links().contains(target);
            if (!oneClick && !recent.contains(start.title()) && !recent.contains(target)) {
                return puzzle;
            }
        }
        return puzzle;
    }

    private static ResponseStatusException notStarted() {
        return new ResponseStatusException(HttpStatus.CONFLICT,
                "We have no record of you starting this puzzle. Your browser may be blocking cookies.");
    }
}
