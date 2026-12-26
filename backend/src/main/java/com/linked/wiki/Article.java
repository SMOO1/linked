package com.linked.wiki;

import com.fasterxml.jackson.annotation.JsonIgnore;
import java.util.Set;

/**
 * An article ready to show in the game.
 *
 * @param links titles a player can click in {@code html}; used server-side to find routes
 */
public record Article(String title, String html, @JsonIgnore Set<String> links) {
}
