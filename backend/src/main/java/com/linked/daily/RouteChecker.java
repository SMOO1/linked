package com.linked.daily;

import com.linked.wiki.Article;
import com.linked.wiki.WikiClient;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

/** Replays a player's moves on the real pages, so a result can't be made up. */
@Component
class RouteChecker {

    static final int MAX_MOVES = 200;

    private record Page(String title, Set<String> links) {
        static Page of(Article article) {
            return new Page(article.title(), article.links());
        }
    }

    private final WikiClient wiki;

    RouteChecker(WikiClient wiki) {
        this.wiki = wiki;
    }

    /**
     * @param moves the link clicked at each step, or null for "Go back"
     * @return every page visited, in order
     */
    List<String> replay(DailyPuzzle puzzle, List<String> moves, boolean gaveUp) {
        if (moves.size() > MAX_MOVES) {
            throw invalid("Routes of more than " + MAX_MOVES + " clicks aren't ranked.");
        }
        Deque<Page> stack = new ArrayDeque<>();
        List<String> route = new ArrayList<>();
        stack.push(Page.of(wiki.article(puzzle.start())));
        route.add(stack.peek().title());

        for (String link : moves) {
            if (stack.peek().title().equals(puzzle.target())) {
                throw invalid("This route carries on after the finish.");
            }
            if (link == null) {
                if (stack.size() < 2) {
                    throw invalid("This route goes back past the start.");
                }
                stack.pop();
            } else {
                if (!stack.peek().links().contains(link)) {
                    throw invalid("“" + stack.peek().title() + "” doesn't link to “" + link + "” any more, "
                            + "so this result can't be ranked.");
                }
                stack.push(Page.of(wiki.article(link)));
            }
            route.add(stack.peek().title());
        }
        if (stack.peek().title().equals(puzzle.target()) == gaveUp) {
            throw invalid("This route doesn't match its result.");
        }
        return route;
    }

    private static ResponseStatusException invalid(String message) {
        return new ResponseStatusException(HttpStatus.UNPROCESSABLE_CONTENT, message);
    }
}
