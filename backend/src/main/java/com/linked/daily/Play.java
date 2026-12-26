package com.linked.daily;

import java.time.OffsetDateTime;
import java.util.List;

/** One player's attempt at one puzzle. */
record Play(OffsetDateTime startedAt, OffsetDateTime finishedAt, boolean gaveUp, Integer clicks, List<String> route) {

    boolean finished() {
        return finishedAt != null;
    }
}
