package com.linked.wiki;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Everything the game asks of the MediaWiki API. */
@Component
public class WikiClient {

    /** Most titles MediaWiki accepts in one query. */
    static final int BATCH = 50;

    private final RestClient http;
    private final String apiUrl;
    private final JsonMapper json = JsonMapper.builder().build();

    public WikiClient(@Value("${wiki.api-url}") String apiUrl, @Value("${wiki.user-agent}") String userAgent) {
        this.apiUrl = apiUrl;
        var requests = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build());
        requests.setReadTimeout(Duration.ofSeconds(15));
        this.http = RestClient.builder()
                .requestFactory(requests)
                .defaultHeader(HttpHeaders.USER_AGENT, userAgent)
                .build();
    }

    @Cacheable("articles")
    public Article article(String title) {
        JsonNode parse = call(title, Map.of(
                "action", "parse",
                "page", title,
                "prop", "text",
                "redirects", "1",
                "disableeditsection", "1",
                "disabletoc", "1")).path("parse");
        return ArticleCleaner.clean(parse.path("title").asString(title), parse.path("text").asString(""));
    }

    @Cacheable("topics")
    public Topic topic(String title) {
        JsonNode page = call(title, Map.of(
                "action", "query",
                "titles", title,
                "redirects", "1",
                "prop", "description|extracts|pageimages",
                "exintro", "1",
                "explaintext", "1",
                "exsentences", "2",
                "piprop", "thumbnail",
                "pithumbsize", "320")).path("query").path("pages").path(0);
        if (page.isMissingNode() || page.path("missing").asBoolean(false)
                || page.path("invalid").asBoolean(false) || page.path("ns").asInt(0) != 0) {
            throw WikiException.notFound(title);
        }
        return toTopic(page);
    }

    @Cacheable("searches")
    public List<Topic> search(String text) {
        JsonNode pages = call(text, Map.of(
                "action", "query",
                "generator", "prefixsearch",
                "gpssearch", text,
                "gpsnamespace", "0",
                "gpslimit", "6",
                "redirects", "1",
                "prop", "description|pageimages",
                "piprop", "thumbnail",
                "pithumbsize", "120")).path("query").path("pages");
        List<JsonNode> found = new ArrayList<>();
        pages.forEach(found::add);
        found.sort(Comparator.comparingInt(page -> page.path("index").asInt(0)));
        return found.stream().map(WikiClient::toTopic).toList();
    }

    /** Articles that link to {@code title}, oldest first, which tends to put the major ones up front. */
    public List<String> backlinks(String title, int limit) {
        List<String> titles = new ArrayList<>();
        call(title, Map.of(
                "action", "query",
                "list", "backlinks",
                "bltitle", title,
                "blnamespace", "0",
                "blfilterredir", "nonredirects",
                "bllimit", String.valueOf(limit))).path("query").path("backlinks")
                .forEach(link -> titles.add(link.path("title").asString("")));
        return titles;
    }

    /** For each of {@code from}, which of {@code to} it links to. Both are limited to one batch. */
    public Map<String, Set<String>> linksBetween(Collection<String> from, Collection<String> to) {
        Map<String, Set<String>> links = new LinkedHashMap<>();
        call("", Map.of(
                "action", "query",
                "titles", String.join("|", from),
                "redirects", "1",
                "prop", "links",
                "pltitles", String.join("|", to),
                "pllimit", "max")).path("query").path("pages").forEach(page -> {
                    Set<String> targets = new LinkedHashSet<>();
                    page.path("links").forEach(link -> targets.add(link.path("title").asString("")));
                    if (!targets.isEmpty()) {
                        links.put(page.path("title").asString(""), targets);
                    }
                });
        return links;
    }

    private static Topic toTopic(JsonNode page) {
        return new Topic(
                page.path("title").asString(""),
                textOrNull(page.path("description")),
                textOrNull(page.path("extract")),
                textOrNull(page.path("thumbnail").path("source")));
    }

    private static String textOrNull(JsonNode node) {
        String text = node.asString("").strip();
        return text.isEmpty() ? null : text;
    }

    private JsonNode call(String subject, Map<String, String> params) {
        String query = params.entrySet().stream()
                .map(e -> encode(e.getKey()) + "=" + encode(e.getValue()))
                .collect(Collectors.joining("&")) + "&format=json&formatversion=2";
        JsonNode response;
        try {
            // Batches of titles can outgrow a URL, so those go in the request body.
            String body = query.length() < 1500
                    ? http.get().uri(URI.create(apiUrl + "?" + query)).retrieve().body(String.class)
                    : http.post().uri(URI.create(apiUrl)).contentType(MediaType.APPLICATION_FORM_URLENCODED)
                            .body(query.getBytes(StandardCharsets.UTF_8)).retrieve().body(String.class);
            response = json.readTree(body == null ? "{}" : body);
        } catch (RestClientException | JacksonException e) {
            throw WikiException.unavailable(e);
        }
        if (response.has("error")) {
            String code = response.path("error").path("code").asString("");
            if (code.equals("missingtitle") || code.equals("invalidtitle") || code.equals("pagecannotexist")) {
                throw WikiException.notFound(subject);
            }
            throw WikiException.unavailable(new IllegalStateException("MediaWiki error: " + response.path("error")));
        }
        return response;
    }

    private static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }
}
