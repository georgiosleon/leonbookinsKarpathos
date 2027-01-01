package com.leonsoft.api;

import com.leonsoft.services.ReportExecutionService;
import com.lowagie.text.Document;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Map;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/reports")
public class ReportRunController {
    private final ReportExecutionService service;

    public ReportRunController(ReportExecutionService service) { this.service = service; }

    @GetMapping(path = "/run/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ReportRunResult run(@PathVariable String id,
                               @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                               @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                               @RequestParam(required = false) String assetId,
                               @RequestParam(required = false) String assetType,
                               @RequestParam(required = false) String groupBy) {
        return service.run(id, from, to, assetId, assetType, groupBy);
    }

    @GetMapping(path = "/run/{id}/pdf")
    public void runPdf(@PathVariable String id,
                       @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                       @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                       @RequestParam(required = false) String assetId,
                       @RequestParam(required = false) String assetType,
                       @RequestParam(required = false) String groupBy,
                       HttpServletResponse response) throws IOException {
        ReportRunResult result = service.run(id, from, to, assetId, assetType, groupBy); // same canonical result
        response.setContentType("application/pdf");
        response.setHeader("Content-Disposition", "attachment; filename=report-" + safe(id) + ".pdf");

        Document document = new Document(PageSize.A4.rotate());
        PdfWriter.getInstance(document, response.getOutputStream());
        document.open();
        document.add(new Paragraph(result.name() + " (" + result.kind() + ")"));
        document.add(new Paragraph("Period: " + String.valueOf(result.params().get("from")) + " to " + String.valueOf(result.params().get("to"))));
        document.add(new Paragraph("Group by: " + String.valueOf(result.groupBy())));
        document.add(new Paragraph(" "));

        if (!result.rows().isEmpty()) {
            PdfPTable table = new PdfPTable(result.columns().size());
            table.setWidthPercentage(100);
            for (String col : result.columns()) table.addCell(col);
            for (Map<String, Object> row : result.rows()) {
                for (String col : result.columns()) table.addCell(format(row.get(col)));
            }
            document.add(table);
        } else {
            document.add(new Paragraph("No rows."));
        }

        if (result.totals() != null && !result.totals().isEmpty()) {
            document.add(new Paragraph(" "));
            document.add(new Paragraph("Totals:"));
            for (var e : result.totals().entrySet()) {
                document.add(new Paragraph(e.getKey() + ": " + format(e.getValue())));
            }
        }
        if (result.checks() != null && !result.checks().isEmpty()) {
            document.add(new Paragraph(" "));
            document.add(new Paragraph("Checks:"));
            for (var e : result.checks().entrySet()) {
                document.add(new Paragraph(e.getKey() + ": " + format(e.getValue())));
            }
        }
        document.close();
    }

    private static String format(Object v) {
        if (v == null) return "";
        if (v instanceof BigDecimal bd) return bd.toPlainString();
        return String.valueOf(v);
    }
    private static String safe(String v) { return v == null ? "report" : v.replaceAll("[^a-zA-Z0-9._-]", "_"); }
}
