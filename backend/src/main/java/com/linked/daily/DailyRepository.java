package com.linked.daily;

import java.sql.Types;
import java.time.OffsetDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class DailyRepository {

    private final JdbcClient db;

    DailyRepository(JdbcClient db) {
        this.db = db;
    }

    Optional<DailyPuzzle> puzzle(int number) {
        return db.sql("select start_title, target_title from daily_puzzle where puzzle_number = ?")
                .param(number)
                .query((row, i) -> new DailyPuzzle(number, row.getString(1), row.getString(2)))
                .optional();
    }

    /** Titles used by the puzzles just before {@code number}. */
    Set<String> recentTitles(int number, int days) {
        Set<String> titles = new HashSet<>();
        db.sql("select start_title, target_title from daily_puzzle where puzzle_number between ? and ?")
                .param(number - days).param(number - 1)
                .query(row -> {
                    titles.add(row.getString(1));
                    titles.add(row.getString(2));
                });
        return titles;
    }

    /** Saves the puzzle unless another request got there first, and returns the one that was kept. */
    DailyPuzzle save(DailyPuzzle puzzle) {
        try {
            db.sql("insert into daily_puzzle (puzzle_number, start_title, target_title) values (?, ?, ?)")
                    .param(puzzle.number()).param(puzzle.start()).param(puzzle.target())
                    .update();
        } catch (DuplicateKeyException alreadySaved) {
            return puzzle(puzzle.number()).orElseThrow();
        }
        return puzzle;
    }

    Optional<Play> play(int number, UUID player) {
        return db.sql("""
                        select started_at, finished_at, gave_up, clicks, seconds, route
                        from daily_play where puzzle_number = ? and player = ?""")
                .param(number).param(player)
                .query((row, i) -> {
                    String route = row.getString("route");
                    return new Play(
                            row.getObject("started_at", OffsetDateTime.class),
                            row.getObject("finished_at", OffsetDateTime.class),
                            row.getBoolean("gave_up"),
                            row.getInt("clicks"),
                            row.getInt("seconds"),
                            route == null ? List.of() : route.lines().toList());
                })
                .optional();
    }

    void start(int number, UUID player, OffsetDateTime now) {
        try {
            db.sql("insert into daily_play (puzzle_number, player, started_at) values (?, ?, ?)")
                    .param(number).param(player).param(now)
                    .update();
        } catch (DuplicateKeyException alreadyStarted) {
            // Keep the first start time.
        }
    }

    /**
     * Only the first finish counts.
     *
     * @param score null if the player gave up
     */
    void finish(int number, UUID player, OffsetDateTime now, int seconds, Score score, List<String> route) {
        db.sql("""
                        update daily_play
                        set finished_at = ?, gave_up = ?, clicks = ?, seconds = ?, score = ?, route = ?
                        where puzzle_number = ? and player = ? and finished_at is null""")
                .param(now).param(score == null).param(route.size() - 1).param(seconds)
                .param(5, score == null ? null : score.total(), Types.INTEGER)
                .param(String.join("\n", route)).param(number).param(player)
                .update();
    }

    Standing.Totals totals(int number, int score) {
        return db.sql("""
                        select count(*) as players,
                               count(score) as made,
                               sum(case when score is null or score < ? then 1 else 0 end) as worse,
                               avg(score) as average_score,
                               stddev_pop(score) as spread,
                               avg(case when score is not null then clicks end) as average_clicks,
                               avg(case when score is not null then seconds end) as average_seconds
                        from daily_play
                        where puzzle_number = ? and finished_at is not null""")
                .param(score).param(number)
                .query((row, i) -> new Standing.Totals(
                        row.getInt("players"), row.getInt("made"), row.getInt("worse"),
                        row.getDouble("average_score"), row.getDouble("spread"),
                        row.getDouble("average_clicks"), row.getDouble("average_seconds")))
                .single();
    }
}
