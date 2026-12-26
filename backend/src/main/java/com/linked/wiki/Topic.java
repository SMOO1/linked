package com.linked.wiki;

/** Short facts about an article. Everything except the title may be null. */
public record Topic(String title, String description, String extract, String thumbnail) {
}
