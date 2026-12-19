package com.leonsoft.services;

import static org.junit.jupiter.api.Assertions.*;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletResponse;

class SimpleTablePdfExporterTest {
    @Test
    void exportsPdf() throws Exception {
        MockHttpServletResponse response = new MockHttpServletResponse();
        new SimpleTablePdfExporter("Test", List.of("A","B"), List.of(List.of("1","2"))).export(response);
        byte[] bytes = response.getContentAsByteArray();
        assertTrue(bytes.length > 100);
        assertEquals('%', (char) bytes[0]);
        assertEquals('P', (char) bytes[1]);
        assertEquals('D', (char) bytes[2]);
        assertEquals('F', (char) bytes[3]);
    }
}
