package com.leonsoft.utils;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import org.junit.jupiter.api.Test;

class RichTextSanitizerTest {

    @Test
    void allowsBasicFormattingAndStripsAttributes() {
        String html = "<p onclick=\"x()\"><strong>Hello</strong> <em>world</em><script>alert(1)</script></p>";
        String sanitized = RichTextSanitizer.sanitize(html);
        assertEquals("<p><strong>Hello</strong> <em>world</em>alert(1)</p>", sanitized);
    }

    @Test
    void removesDisallowedTagsButKeepsText() {
        assertEquals("text", RichTextSanitizer.sanitize("<img src=x onerror=1>text"));
    }

    @Test
    void blankReturnsNull() {
        assertNull(RichTextSanitizer.sanitize("   "));
        assertNull(RichTextSanitizer.sanitize(null));
    }

    @Test
    void normalizesBr() {
        assertEquals("<br>", RichTextSanitizer.sanitize("<br class=\"x\">"));
    }
}
