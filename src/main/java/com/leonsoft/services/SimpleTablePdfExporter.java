package com.leonsoft.services;

import com.lowagie.text.*;
import com.lowagie.text.pdf.*;
import jakarta.servlet.http.HttpServletResponse;
import java.awt.Color;
import java.io.IOException;
import java.util.List;

public class SimpleTablePdfExporter {
    private final String title;
    private final List<String> headers;
    private final List<List<String>> rows;

    public SimpleTablePdfExporter(String title, List<String> headers, List<List<String>> rows) {
        this.title = title; this.headers = headers; this.rows = rows;
    }

    public void export(HttpServletResponse response) throws DocumentException, IOException {
        try (Document document = new Document(PageSize.A4.rotate(), 20, 20, 24, 20)) {
            PdfWriter.getInstance(document, response.getOutputStream());
            document.open();
            Font titleFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 14);
            Paragraph p = new Paragraph(title, titleFont);
            p.setSpacingAfter(10);
            document.add(p);
            PdfPTable table = new PdfPTable(headers.size());
            table.setWidthPercentage(100);
            Font headFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 8);
            for (String h : headers) {
                PdfPCell cell = new PdfPCell(new Phrase(h, headFont));
                cell.setBackgroundColor(new Color(235, 239, 245));
                cell.setPadding(4);
                table.addCell(cell);
            }
            Font bodyFont = FontFactory.getFont(FontFactory.HELVETICA, 8);
            if (rows.isEmpty()) {
                PdfPCell empty = new PdfPCell(new Phrase("No data", bodyFont));
                empty.setColspan(headers.size());
                empty.setPadding(5);
                table.addCell(empty);
            } else {
                for (List<String> row : rows) {
                    for (String v : row) {
                        PdfPCell cell = new PdfPCell(new Phrase(v == null ? "" : v, bodyFont));
                        cell.setPadding(3);
                        table.addCell(cell);
                    }
                }
            }
            document.add(table);
        }
    }
}
