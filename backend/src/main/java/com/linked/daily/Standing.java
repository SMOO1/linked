package com.linked.daily;

import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/**
 * A finished attempt and how it compares with everyone else's.
 *
 * @param players    everyone who has finished or given up, including this player
 * @param beat       percent of the other players who needed more clicks or gave up; null when
 *                   this player gave up or nobody else has finished yet
 * @param tied       other players who finished in the same number of clicks
 * @param average    average clicks among players who made it, or null if nobody has
 * @param counts     how many players made it in each number of clicks, fewest clicks first
 */
public record Standing(int number, boolean gaveUp, int clicks, long seconds, List<String> route,
        int players, int playersGaveUp, Integer beat, int tied, Double average, List<Count> counts) {

    public record Count(int clicks, int players) {
    }

    /** Totals across all players of one puzzle. */
    record Totals(int gaveUp, TreeMap<Integer, Integer> byClicks) {
    }

    static Standing of(int number, Play play, Totals totals) {
        int made = 0;
        long clickSum = 0;
        int worse = totals.gaveUp();
        for (Map.Entry<Integer, Integer> entry : totals.byClicks().entrySet()) {
            made += entry.getValue();
            clickSum += (long) entry.getKey() * entry.getValue();
            if (entry.getKey() > play.clicks()) {
                worse += entry.getValue();
            }
        }
        int players = made + totals.gaveUp();
        int others = players - 1;
        Integer beat = play.gaveUp() || others == 0 ? null : (int) (100L * worse / others);
        int tied = play.gaveUp() ? 0 : totals.byClicks().getOrDefault(play.clicks(), 1) - 1;
        Double average = made == 0 ? null : Math.round(10.0 * clickSum / made) / 10.0;
        return new Standing(number, play.gaveUp(), play.clicks(),
                play.finishedAt().toEpochSecond() - play.startedAt().toEpochSecond(), play.route(),
                players, totals.gaveUp(), beat, tied, average,
                totals.byClicks().entrySet().stream().map(e -> new Count(e.getKey(), e.getValue())).toList());
    }
}
