package com.linked.daily;

import com.linked.wiki.Topic;
import com.linked.wiki.WikiClient;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Players are told apart by a random ID in a cookie. There are no accounts. */
@RestController
@RequestMapping("/api/daily")
public class DailyController {

    private static final String COOKIE = "linked_player";

    /**
     * @param elapsed  seconds since this player started, or null if they haven't
     * @param standing their result, or null if they haven't finished
     */
    public record Daily(int number, Topic start, Topic target, OffsetDateTime nextAt, Long elapsed, Standing standing) {
    }

    public record Started(long elapsed) {
    }

    /** @param moves the link clicked at each step, or null for "Go back" */
    public record Finish(List<String> moves, boolean gaveUp) {
    }

    private final DailyService daily;
    private final WikiClient wiki;

    public DailyController(DailyService daily, WikiClient wiki) {
        this.daily = daily;
        this.wiki = wiki;
    }

    @GetMapping
    public ResponseEntity<Daily> today(@CookieValue(name = COOKIE, required = false) String cookie) {
        UUID player = parse(cookie);
        DailyPuzzle puzzle = daily.today();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(new Daily(
                puzzle.number(),
                wiki.topic(puzzle.start()),
                wiki.topic(puzzle.target()),
                daily.nextAt(),
                player == null ? null : daily.elapsed(puzzle.number(), player),
                player == null ? null : daily.standing(puzzle.number(), player).orElse(null)));
    }

    @PostMapping("/{number}/start")
    public Started start(@PathVariable("number") int number,
            @CookieValue(name = COOKIE, required = false) String cookie,
            HttpServletRequest request, HttpServletResponse response) {
        UUID player = parse(cookie);
        if (player == null) {
            player = UUID.randomUUID();
        }
        long elapsed = daily.start(number, player);
        // Sent every time so the cookie doesn't expire on regular players.
        response.addHeader(HttpHeaders.SET_COOKIE, ResponseCookie.from(COOKIE, player.toString())
                .httpOnly(true).secure(request.isSecure()).sameSite("Lax").path("/")
                .maxAge(Duration.ofDays(400)).build().toString());
        return new Started(elapsed);
    }

    @PostMapping("/{number}/finish")
    public Standing finish(@PathVariable("number") int number, @RequestBody Finish finish,
            @CookieValue(name = COOKIE, required = false) String cookie) {
        UUID player = parse(cookie);
        List<String> moves = finish.moves() == null ? List.of() : finish.moves();
        return daily.finish(number, player == null ? new UUID(0, 0) : player, moves, finish.gaveUp());
    }

    private static UUID parse(String cookie) {
        try {
            return cookie == null ? null : UUID.fromString(cookie);
        } catch (IllegalArgumentException invalid) {
            return null;
        }
    }
}
