package com.linked.daily;

/**
 * Up to 600 points for few clicks and 400 for a quick time. Each extra click costs 15% of the click
 * points, and every three minutes halves the time points, so a slow start is never hopeless.
 * The frontend has the same formula in score.ts for practice games.
 */
record Score(int clickPoints, int timePoints) {

    static Score of(int clicks, long seconds) {
        return new Score(
                (int) Math.round(600 * Math.pow(0.85, Math.max(0, clicks - 1))),
                (int) Math.round(400 * Math.pow(0.5, Math.max(0, seconds) / 180.0)));
    }

    int total() {
        return clickPoints + timePoints;
    }
}
