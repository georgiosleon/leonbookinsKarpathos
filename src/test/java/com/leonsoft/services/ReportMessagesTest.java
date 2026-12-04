package com.leonsoft.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

import java.util.Locale;
import org.junit.jupiter.api.Test;

class ReportMessagesTest {

    @Test
    void mapsEverySupportedLanguageToItsReportBundle() {
        assertEquals(Locale.UK, ReportMessages.supportedLocale("en"));
        assertEquals(Locale.forLanguageTag("el-GR"), ReportMessages.supportedLocale("el"));
        assertEquals(Locale.UK, ReportMessages.supportedLocale("unsupported"));
        assertEquals(Locale.UK, ReportMessages.supportedLocale(null));

        for (String language : new String[] {"el"}) {
            assertNotEquals(
                    ReportMessages.text(Locale.UK, "report.from"),
                    ReportMessages.text(Locale.forLanguageTag(language), "report.from"));
        }
    }
}
