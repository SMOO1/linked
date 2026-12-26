package com.linked.daily;

import java.util.List;

/**
 * A finished attempt and how it compares with everyone else's.
 *
 * @param score         null if this player gave up, along with both parts of it
 * @param players       everyone who has finished or given up, including this player
 * @param beat          percent of the other players who scored less or gave up; null when this
 *                      player gave up or nobody else has finished yet
 * @param averageScore  mean score of players who made it, or null if nobody has
 * @param spread        standard deviation of those scores
 */
public record Standing(int number, boolean gaveUp, int clicks, int seconds, List<String> route,
        Integer score, Integer clickPoints, Integer timePoints,
        int players, int playersGaveUp, Integer beat,
        Double averageScore, double spread, Double averageClicks, Double averageSeconds) {

    /**
     * Totals across all players of one puzzle. Averages cover only those who made it.
     *
     * @param worse players who scored less than the score asked about, or gave up
     */
    record Totals(int players, int made, int worse,
            double averageScore, double spread, double averageClicks, double averageSeconds) {
    }

    static Standing of(int number, Play play, Score score, Totals totals) {
        int others = totals.players() - 1;
        boolean anyoneMadeIt = totals.made() > 0;
        return new Standing(number, play.gaveUp(), play.clicks(), play.seconds(), play.route(),
                score == null ? null : score.total(),
                score == null ? null : score.clickPoints(),
                score == null ? null : score.timePoints(),
                totals.players(), totals.players() - totals.made(),
                score == null || others == 0 ? null : (int) (100L * totals.worse() / others),
                anyoneMadeIt ? totals.averageScore() : null,
                totals.spread(),
                anyoneMadeIt ? totals.averageClicks() : null,
                anyoneMadeIt ? totals.averageSeconds() : null);
    }
}
