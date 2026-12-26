package com.linked.wiki;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class ArticleCleanerTest {

    private static Article clean(String html) {
        return ArticleCleaner.clean("Test", "<div class=\"mw-parser-output\">" + html + "</div>");
    }

    @Test
    void articleLinksBecomeInGameLinks() {
        Article article = clean("<p><a href=\"/wiki/Blue_whale#Diet\" title=\"x\" class=\"mw-redirect\">whale</a></p>");

        assertThat(article.html()).contains("<a href=\"#\" data-wiki=\"Blue whale\">whale</a>");
        assertThat(article.links()).containsExactly("Blue whale");
    }

    @Test
    void decodesTitles() {
        assertThat(ArticleCleaner.articleTitle("/wiki/Pok%C3%A9mon")).isEqualTo("Pokémon");
        assertThat(ArticleCleaner.articleTitle("/wiki/C++")).isEqualTo("C++");
        assertThat(ArticleCleaner.articleTitle("/wiki/Star_Trek:_Voyager")).isEqualTo("Star Trek: Voyager");
    }

    @Test
    void linksThatLeaveTheGameBecomePlainText() {
        Article article = clean("""
                <p><a href="https://example.com">site</a> <a href="/wiki/Help:IPA">ipa</a>
                <a href="/w/index.php?title=Nope&amp;redlink=1">red</a> <a href="/wiki/Template_talk:X">talk</a></p>""");

        assertThat(article.html()).doesNotContain("<a").contains("site", "ipa", "red", "talk");
        assertThat(article.links()).isEmpty();
    }

    @Test
    void dropsReferenceSectionsButKeepsWhatFollows() {
        Article article = clean("""
                <div class="mw-heading mw-heading2"><h2>History</h2></div><p>kept one</p>
                <div class="mw-heading mw-heading2"><h2>References</h2></div><p>gone</p>
                <div class="mw-heading mw-heading3"><h3>Sub</h3></div><p>gone too</p>
                <div class="mw-heading mw-heading2"><h2>See also</h2></div><p>kept two</p>""");

        assertThat(article.html()).contains("kept one", "kept two").doesNotContain("gone", "Sub", "References");
    }

    @Test
    void removesScriptsHandlersAndNavigationBoxes() {
        Article article = clean("""
                <script>alert(1)</script><p onclick="alert(1)" style="color:red">text</p>
                <div class="navbox"><a href="/wiki/Hidden">hidden</a></div>
                <span style="display:none">secret</span>""");

        assertThat(article.html()).contains("<p>text</p>").doesNotContain("alert", "hidden", "secret", "style");
        assertThat(article.links()).isEmpty();
    }

    @Test
    void imagesLoadOverHttpsAndLoseTheirFileLink() {
        Article article = clean("""
                <figure><a href="/wiki/File:Cat.jpg"><img src="//upload.wikimedia.org/cat.jpg"
                srcset="//upload.wikimedia.org/cat2.jpg 1.5x, //upload.wikimedia.org/cat3.jpg 2x"></a></figure>""");

        assertThat(article.html())
                .contains("src=\"https://upload.wikimedia.org/cat.jpg\"", ", https://upload.wikimedia.org/cat3.jpg 2x")
                .doesNotContain("<a", "\"//");
    }
}
