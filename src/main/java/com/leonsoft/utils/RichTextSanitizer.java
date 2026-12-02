package com.leonsoft.utils;

import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class RichTextSanitizer {
    private static final String BR_TAG = "BR";
    private static final String CLOSING_SLASH = "/";
    private static final Set<String> ALLOWED_TAGS = Set.of(
            "B", "STRONG", "I", "EM", "U", "UL", "OL", "LI", BR_TAG, "P", "DIV");
    private static final Pattern TAG_PATTERN = Pattern.compile("(?is)<(/?)([a-z0-9]+)([^>]*)>");

    private RichTextSanitizer() {
    }

    public static String sanitize(String html) {
        if (html == null || html.isBlank()) {
            return null;
        }
        StringBuffer out = new StringBuffer();
        Matcher matcher = TAG_PATTERN.matcher(html);
        while (matcher.find()) {
            String slash = matcher.group(1);
            String tag = matcher.group(2).toUpperCase(Locale.ROOT);
            if (ALLOWED_TAGS.contains(tag)) {
                if (BR_TAG.equals(tag)) {
                    matcher.appendReplacement(out, Matcher.quoteReplacement("<br>"));
                } else if (CLOSING_SLASH.equals(slash)) {
                    matcher.appendReplacement(out, Matcher.quoteReplacement("</" + tag.toLowerCase(Locale.ROOT) + ">"));
                } else {
                    matcher.appendReplacement(out, Matcher.quoteReplacement("<" + tag.toLowerCase(Locale.ROOT) + ">"));
                }
            } else {
                matcher.appendReplacement(out, "");
            }
        }
        matcher.appendTail(out);
        String sanitized = out.toString().trim();
        return sanitized.isEmpty() ? null : sanitized;
    }
}
