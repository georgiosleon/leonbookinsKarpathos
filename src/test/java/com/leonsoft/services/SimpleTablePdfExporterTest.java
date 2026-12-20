package com.leonsoft.services;

import static org.junit.jupiter.api.Assertions.*;

import com.lowagie.text.pdf.PdfReader;
import com.lowagie.text.pdf.parser.PdfTextExtractor;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletResponse;

class SimpleTablePdfExporterTest {
    @Test
    void exportsPdf() throws Exception {
        MockHttpServletResponse response = new MockHttpServletResponse();
        new SimpleTablePdfExporter("Test Report", List.of("ColA", "ColB"), List.of(List.of("v1", "v2"))).export(response);
        byte[] bytes = response.getContentAsByteArray();
        assertTrue(bytes.length > 100);
        assertEquals('%', (char) bytes[0]);
        assertEquals('P', (char) bytes[1]);
        assertEquals('D', (char) bytes[2]);
        assertEquals('F', (char) bytes[3]);

        try (PdfReader reader = new PdfReader(bytes)) {
            String text = new PdfTextExtractor(reader).getTextFromPage(1);
            assertTrue(text.contains("Test Report"));
            assertTrue(text.contains("ColA"));
            assertTrue(text.contains("ColB"));
            assertTrue(text.contains("v1"));
            assertTrue(text.contains("v2"));
        }
    }
}
