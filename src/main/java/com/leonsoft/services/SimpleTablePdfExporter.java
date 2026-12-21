package com.leonsoft.services;

import com.lowagie.text.*;
import com.lowagie.text.pdf.*;
import jakarta.servlet.http.HttpServletResponse;
import java.awt.Color;
import java.io.IOException;
import java.util.List;

public class SimpleTablePdfExporter {
    private final String title;
    private final String subtitle;
    private final List<String> headers;
    private final List<List<String>> rows;
    private final List<String> totalsRow;
    private final List<Section> extraSections;

    public record Section(String title, List<String> headers, List<List<String>> rows) {}

    public SimpleTablePdfExporter(String title, List<String> headers, List<List<String>> rows) {
        this(title, null, headers, rows, null, List.of());
    }

    public SimpleTablePdfExporter(String title, String subtitle, List<String> headers, List<List<String>> rows, List<String> totalsRow, List<Section> extraSections) {
        this.title = title;
        this.subtitle = subtitle;
        this.headers = headers;
        this.rows = rows;
        this.totalsRow = totalsRow;
        this.extraSections = extraSections == null ? List.of() : extraSections;
    }

    public void export(HttpServletResponse response) throws DocumentException, IOException {
        try (Document document = new Document(PageSize.A4.rotate(), 20, 20, 24, 20)) {
            PdfWriter.getInstance(document, response.getOutputStream());
            document.open();
            Font titleFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 14);
            Paragraph p = new Paragraph(title, titleFont);
            p.setSpacingAfter(subtitle == null || subtitle.isBlank() ? 10 : 4);
            document.add(p);
            if (subtitle != null && !subtitle.isBlank()) {
                Paragraph sub = new Paragraph(subtitle, FontFactory.getFont(FontFactory.HELVETICA, 9, Color.DARK_GRAY));
                sub.setSpacingAfter(10);
                document.add(sub);
            }
            addTable(document, headers, rows, totalsRow);
            for (Section section : extraSections) {
                Paragraph sh = new Paragraph(section.title(), FontFactory.getFont(FontFactory.HELVETICA_BOLD, 11));
                sh.setSpacingBefore(12);
                sh.setSpacingAfter(6);
                document.add(sh);
                addTable(document, section.headers(), section.rows(), null);
            }
        }
    }

    private void addTable(Document document, List<String> hdrs, List<List<String>> bodyRows, List<String> totalRow) throws DocumentException {
        PdfPTable table = new PdfPTable(hdrs.size());
        table.setWidthPercentage(100);
        Font headFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 8);
        for (String h : hdrs) {
            PdfPCell cell = new PdfPCell(new Phrase(h, headFont));
            cell.setBackgroundColor(new Color(235, 239, 245));
            cell.setPadding(4);
            table.addCell(cell);
        }
        Font bodyFont = FontFactory.getFont(FontFactory.HELVETICA, 8);
        if (bodyRows.isEmpty()) {
            PdfPCell empty = new PdfPCell(new Phrase("No data", bodyFont));
            empty.setColspan(hdrs.size());
            empty.setPadding(5);
            table.addCell(empty);
        } else {
            for (List<String> row : bodyRows) {
                addRow(table, row, bodyFont, false);
            }
            if (totalRow != null && !totalRow.isEmpty()) {
                addRow(table, totalRow, FontFactory.getFont(FontFactory.HELVETICA_BOLD, 8), true);
            }
        }
        document.add(table);
    }

    private void addRow(PdfPTable table, List<String> row, Font font, boolean total) {
        for (int i = 0; i < row.size(); i++) {
            String v = row.get(i);
            PdfPCell cell = new PdfPCell(new Phrase(v == null ? "" : v, font));
            cell.setPadding(3);
            if (total) {
                cell.setBackgroundColor(new Color(246, 248, 251));
                cell.setBorderWidthTop(1.5f);
            }
            table.addCell(cell);
        }
    }
}
