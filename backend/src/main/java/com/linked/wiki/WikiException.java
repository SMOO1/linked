package com.linked.wiki;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/** A Wikipedia lookup that failed, with a message that can be shown to players. */
public class WikiException extends ResponseStatusException {

    private WikiException(HttpStatus status, String message, Throwable cause) {
        super(status, message, cause);
    }

    static WikiException notFound(String title) {
        return new WikiException(HttpStatus.NOT_FOUND, "Wikipedia has no article called “" + title + "”.", null);
    }

    static WikiException unavailable(Throwable cause) {
        return new WikiException(HttpStatus.BAD_GATEWAY, "Wikipedia didn't respond. Try again in a moment.", cause);
    }
}
