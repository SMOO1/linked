package com.linked.daily;

import java.time.OffsetDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.TreeMap;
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
                        select started_at, finished_at, gave_up, clicks, route
                        from daily_play where puzzle_number = ? and player = ?""")
                .param(number).param(player)
                .query((row, i) -> {
                    int clicks = row.getInt("clicks");
                    boolean noClicks = row.wasNull();
                    String route = row.getString("route");
                    return new Play(
                            row.getObject("started_at", OffsetDateTime.class),
                            row.getObject("finished_at", OffsetDateTime.class),
                            row.getBoolean("gave_up"),
                            noClicks ? null : clicks,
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

    /** Only the first finish counts. */
    void finish(int number, UUID player, OffsetDateTime now, boolean gaveUp, List<String> route) {
        db.sql("""
                        update daily_play set finished_at = ?, gave_up = ?, clicks = ?, route = ?
                        where puzzle_number = ? and player = ? and finished_at is null""")
                .param(now).param(gaveUp).param(route.size() - 1).param(String.join("\n", route))
                .param(number).param(player)
                .update();
    }

    Standing.Totals totals(int number) {
        TreeMap<Integer, Integer> byClicks = new TreeMap<>();
        int[] gaveUp = {0};
        db.sql("""
                        select gave_up, clicks, count(*) from daily_play
                        where puzzle_number = ? and finished_at is not null
                        group by gave_up, clicks""")
                .param(number)
                .query(row -> {
                    if (row.getBoolean(1)) {
                        gaveUp[0] += row.getInt(3);
                    } else {
                        byClicks.put(row.getInt(2), row.getInt(3));
                    }
                });
        return new Standing.Totals(gaveUp[0], byClicks);
    }
}
