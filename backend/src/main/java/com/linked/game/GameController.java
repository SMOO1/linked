package com.linked.game;

import com.linked.wiki.Article;
import com.linked.wiki.RouteFinder;
import com.linked.wiki.Topic;
import com.linked.wiki.WikiClient;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class GameController {

    public record Route(List<String> titles) {
    }

    private final WikiClient wiki;
    private final RouteFinder routes;
    private final TopicPool pool;

    public GameController(WikiClient wiki, RouteFinder routes, TopicPool pool) {
        this.wiki = wiki;
        this.routes = routes;
        this.pool = pool;
    }

    @GetMapping("/challenge")
    public Challenge challenge() {
        TopicPool.Pair pair = pool.randomPair(ThreadLocalRandom.current());
        return new Challenge(wiki.topic(pair.start()), wiki.topic(pair.target()));
    }

    @GetMapping("/topic")
    public Topic topic(@RequestParam("title") String title) {
        return wiki.topic(checkTitle(title));
    }

    @GetMapping("/search")
    public List<Topic> search(@RequestParam("q") String q) {
        String text = q.strip();
        return text.isEmpty() ? List.of() : wiki.search(checkTitle(text));
    }

    @GetMapping("/article")
    public Article article(@RequestParam("title") String title) {
        return wiki.article(checkTitle(title));
    }

    @GetMapping("/route")
    public Route route(@RequestParam("from") String from, @RequestParam("to") String to) {
        return new Route(routes.find(checkTitle(from), checkTitle(to)));
    }

    /** "|" separates titles in the MediaWiki API, and no title is longer than 255 bytes. */
    private static String checkTitle(String title) {
        String stripped = title.strip();
        if (stripped.isEmpty() || stripped.length() > 255 || stripped.contains("|")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That isn't a valid article title.");
        }
        return stripped;
    }
}
