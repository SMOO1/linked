package com.linked.wiki;

import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.jsoup.safety.Safelist;

/**
 * Turns Wikipedia's rendered HTML into a playable page: article links become
 * {@code <a href="#" data-wiki="Title">}, and everything that would leave the game
 * (references, external links, navigation boxes, scripts) is removed.
 */
public final class ArticleCleaner {

    private static final String JUNK = String.join(",",
            "script", "style", "link", "meta", "audio", "video", "sup.reference", ".reflist", ".references",
            ".navbox", ".vertical-navbox", ".sidebar", ".mw-editsection", ".noprint", ".metadata", ".ambox",
            ".sistersitebox", ".portalbox", ".authority-control", ".mw-empty-elt", "#toc", ".toc",
            ".mwe-math-mathml-inline", ".mwe-math-mathml-display", ".mwe-math-mathml-a11y",
            "[role=navigation]", "[style~=(?i)display:\\s*none]");

    private static final Set<String> SKIPPED_SECTIONS = Set.of(
            "references", "notes", "citations", "sources", "footnotes", "bibliography",
            "further reading", "external links", "notes and references", "references and notes",
            "explanatory notes", "general references", "works cited");

    /** Namespaces that are not articles. Plenty of real titles contain a colon, so match by name. */
    private static final Set<String> NAMESPACES = Set.of(
            "file", "image", "category", "help", "wikipedia", "wp", "template", "portal", "special",
            "talk", "user", "draft", "module", "mediawiki", "book", "timedtext", "media");

    /** The only Wikipedia classes the frontend styles. Others are dropped so they can't clash with ours. */
    private static final Set<String> KEPT_CLASSES = Set.of(
            "infobox", "infobox-above", "infobox-image", "infobox-caption", "infobox-header", "infobox-label",
            "wikitable", "hatnote", "gallery", "gallerybox", "gallerytext", "thumbcaption",
            "mwe-math-fallback-image-inline", "mwe-math-fallback-image-display");

    private static final Safelist SAFE = Safelist.relaxed()
            .addTags("figure", "figcaption", "section", "bdi", "s", "abbr", "center", "hr", "wbr", "ins", "del", "kbd", "samp", "var")
            .addAttributes(":all", "class", "lang", "dir")
            .addAttributes("a", "data-wiki")
            .addAttributes("img", "srcset", "style", "loading")
            .addAttributes("td", "colspan", "rowspan")
            .addAttributes("th", "colspan", "rowspan", "scope")
            .preserveRelativeLinks(true);

    private ArticleCleaner() {
    }

    public static Article clean(String title, String rawHtml) {
        Document doc = Jsoup.parseBodyFragment(rawHtml, "https://en.wikipedia.org/");
        doc.outputSettings().prettyPrint(false);

        doc.select(JUNK).remove();
        removeSkippedSections(doc);
        Set<String> links = rewriteLinks(doc);
        fixImages(doc);
        dropForeignAttributes(doc);

        Document.OutputSettings compact = new Document.OutputSettings().prettyPrint(false);
        String html = Jsoup.clean(doc.body().html(), "https://en.wikipedia.org/", SAFE, compact);
        return new Article(title, html, links);
    }

    private static void removeSkippedSections(Document doc) {
        for (Element h2 : doc.select("h2")) {
            if (!SKIPPED_SECTIONS.contains(h2.text().strip().toLowerCase(Locale.ROOT))) {
                continue;
            }
            // Current markup wraps each heading: <div class="mw-heading"><h2>…</h2></div>
            Element parent = h2.parent();
            Element node = parent != null && parent.hasClass("mw-heading") ? parent : h2;
            Element next = node.nextElementSibling();
            node.remove();
            while (next != null && !startsSection(next)) {
                Element following = next.nextElementSibling();
                next.remove();
                next = following;
            }
        }
    }

    private static boolean startsSection(Element element) {
        return element.nameIs("h2") || (element.hasClass("mw-heading") && element.selectFirst("> h2") != null);
    }

    private static Set<String> rewriteLinks(Document doc) {
        Set<String> links = new LinkedHashSet<>();
        for (Element a : List.copyOf(doc.select("a"))) {
            String target = articleTitle(a.attr("href"));
            if (target == null || a.text().isBlank()) {
                a.unwrap();
                continue;
            }
            a.clearAttributes();
            a.attr("href", "#").attr("data-wiki", target);
            links.add(target);
        }
        return links;
    }

    /** Returns the article title an internal link points to, or null if it isn't an article link. */
    static String articleTitle(String href) {
        if (!href.startsWith("/wiki/")) {
            return null;
        }
        String path = href.substring("/wiki/".length());
        int hash = path.indexOf('#');
        if (hash >= 0) {
            path = path.substring(0, hash);
        }
        String title;
        try {
            title = URLDecoder.decode(path.replace("+", "%2B"), StandardCharsets.UTF_8).replace('_', ' ').strip();
        } catch (IllegalArgumentException malformed) {
            return null;
        }
        if (title.isEmpty()) {
            return null;
        }
        int colon = title.indexOf(':');
        if (colon > 0) {
            String prefix = title.substring(0, colon).toLowerCase(Locale.ROOT);
            if (NAMESPACES.contains(prefix) || prefix.endsWith(" talk")) {
                return null;
            }
        }
        return title;
    }

    private static void fixImages(Document doc) {
        for (Element img : doc.select("img")) {
            String src = img.attr("src");
            if (src.startsWith("//")) {
                img.attr("src", "https:" + src);
            } else if (src.startsWith("/")) {
                img.attr("src", "https://en.wikipedia.org" + src);
            }
            if (img.hasAttr("srcset")) {
                img.attr("srcset", img.attr("srcset").replaceAll("(^|,\\s*)//", "$1https://"));
            }
            img.attr("loading", "lazy");
        }
    }

    private static void dropForeignAttributes(Document doc) {
        for (Element element : doc.body().getAllElements()) {
            // Formulas are images sized through inline styles, so they keep theirs.
            boolean formula = element.nameIs("img") && element.className().contains("mwe-math");
            if (!formula) {
                element.removeAttr("style");
            }
            Set<String> classes = new LinkedHashSet<>(element.classNames());
            classes.retainAll(KEPT_CLASSES);
            if (classes.isEmpty()) {
                element.removeAttr("class");
            } else {
                element.classNames(classes);
            }
        }
    }
}
