package com.linked.daily;

import java.time.OffsetDateTime;
import java.util.List;

/** One player's attempt at one puzzle. Clicks and seconds are zero until it's finished. */
record Play(OffsetDateTime startedAt, OffsetDateTime finishedAt, boolean gaveUp, int clicks, int seconds,
        List<String> route) {

    boolean finished() {
        return finishedAt != null;
    }
}
