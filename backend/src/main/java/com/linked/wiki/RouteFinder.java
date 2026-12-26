package com.linked.wiki;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Component;

/**
 * Looks for a route of up to three clicks between two articles. Every route returned was
 * checked against the pages players see. Three-click routes are sampled, not searched
 * exhaustively, so finding none doesn't prove none exists.
 */
@Component
public class RouteFinder {

    private static final int MAX_FIRST_LINKS = 500;
    private static final int SAMPLED_FIRST_LINKS = 200;
    private static final int SAMPLED_BACKLINKS = 250;
    private static final int MAX_CHECKS = 8;

    private final WikiClient wiki;

    public RouteFinder(WikiClient wiki) {
        this.wiki = wiki;
    }

    /** Titles from start to target inclusive, or an empty list if no short route turned up. */
    @Cacheable("routes")
    public List<String> find(String from, String to) {
        Article start = wiki.article(from);
        String target = wiki.topic(to).title();
        if (start.links().contains(target)) {
            return List.of(start.title(), target);
        }
        List<String> firstLinks = start.links().stream()
                .filter(title -> !title.contains("|"))
                .limit(MAX_FIRST_LINKS)
                .toList();
        List<String> route = twoClicks(start, firstLinks, target);
        return route.isEmpty() ? threeClicks(start, firstLinks, target) : route;
    }

    private List<String> twoClicks(Article start, List<String> firstLinks, String target) {
        int checks = 0;
        for (List<String> batch : batches(firstLinks)) {
            for (String middle : wiki.linksBetween(batch, List.of(target)).keySet()) {
                // The API resolves redirects. Skip pages the start only links to under another name.
                if (!start.links().contains(middle)) {
                    continue;
                }
                if (canClick(middle, target)) {
                    return List.of(start.title(), middle, target);
                }
                if (++checks == MAX_CHECKS) {
                    return List.of();
                }
            }
        }
        return List.of();
    }

    private List<String> threeClicks(Article start, List<String> firstLinks, String target) {
        List<List<String>> before = batches(wiki.backlinks(target, SAMPLED_BACKLINKS));
        int checks = 0;
        for (List<String> batch : batches(firstLinks.stream().limit(SAMPLED_FIRST_LINKS).toList())) {
            for (List<String> candidates : before) {
                for (Map.Entry<String, Set<String>> entry : wiki.linksBetween(batch, candidates).entrySet()) {
                    String second = entry.getKey();
                    if (!start.links().contains(second) || second.equals(start.title())) {
                        continue;
                    }
                    String third = entry.getValue().iterator().next();
                    if (canClick(second, third) && canClick(third, target)) {
                        return List.of(start.title(), second, third, target);
                    }
                    if (++checks == MAX_CHECKS) {
                        return List.of();
                    }
                }
            }
        }
        return List.of();
    }

    /** The API also reports links in parts of the page the game strips out, so look at the page itself. */
    private boolean canClick(String from, String to) {
        return wiki.article(from).links().contains(to);
    }

    private static List<List<String>> batches(List<String> titles) {
        List<List<String>> batches = new ArrayList<>();
        for (int i = 0; i < titles.size(); i += WikiClient.BATCH) {
            batches.add(titles.subList(i, Math.min(titles.size(), i + WikiClient.BATCH)));
        }
        return batches;
    }
}
