package com.leonsoft.api;

import com.lowagie.text.*;
import com.lowagie.text.Font;
import com.lowagie.text.pdf.BaseFont;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;

import jakarta.servlet.http.HttpServletResponse;
import java.awt.Color;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Controller
public class DocsPdfController {

    private static final Set<String> LANGS = Set.of("en","el","fr","de","it","pl","es","ro","nl","pt","cs","hu","sv");
    private static final List<String> PRO_DOCS = List.of("README.md", "business.md", "MATH_PROOF.md", "INSTALL.md", "DEMO_DATA.md", "TECH_STACK_PROTOCOLS.md");

    @GetMapping(value = "/docs/download/kids-guide.pdf", produces = "application/pdf")
    public void kidsPdf(@RequestParam(name = "lang", defaultValue = "en") String lang, HttpServletResponse response) throws Exception {
        String safeLang = safeLang(lang);
        String md = loadDoc("kids-guide.md", safeLang);
        String title = "AssetFlow Kids Guide (" + safeLang.toUpperCase(Locale.ROOT) + ")";
        writePdf(response, "assetflow-kids-guide-" + safeLang + ".pdf", title, List.of(new DocSection("Kids Guide", md)));
    }

    @GetMapping(value = "/docs/download/pro-guide.pdf", produces = "application/pdf")
    public void proPdf(@RequestParam(name = "lang", defaultValue = "en") String lang, HttpServletResponse response) throws Exception {
        String safeLang = safeLang(lang);
        List<DocSection> sections = new ArrayList<>();
        for (String file : PRO_DOCS) {
            sections.add(new DocSection(file, loadDoc(file, safeLang)));
        }
        String title = "AssetFlow Pro Guide (" + safeLang.toUpperCase(Locale.ROOT) + ")";
        writePdf(response, "assetflow-pro-guide-" + safeLang + ".pdf", title, sections);
    }

    private record DocSection(String name, String markdown) {}

    private String safeLang(String lang) {
        if (lang == null) return "en";
        String l = lang.trim().toLowerCase(Locale.ROOT);
        return LANGS.contains(l) ? l : "en";
    }

    private String loadDoc(String file, String lang) throws IOException {
        // try localized first (except en)
        if (!"en".equals(lang)) {
            String localized = "public/docs/" + lang + "/" + file;
            ClassPathResource r = new ClassPathResource(localized);
            if (r.exists()) return readAll(r);
        }
        ClassPathResource en = new ClassPathResource("public/docs/" + file);
        if (en.exists()) return readAll(en);
        return "# " + file + "\n\n(Document not found)";
    }

    private String readAll(ClassPathResource r) throws IOException {
        try (InputStream in = r.getInputStream()) {
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        }
    }

    private void writePdf(HttpServletResponse response, String filename, String title, List<DocSection> sections) throws Exception {
        response.setContentType("application/pdf");
        response.setHeader(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"");

        Document document = new Document(PageSize.A4, 36, 36, 42, 36);
        PdfWriter.getInstance(document, response.getOutputStream());
        document.open();

        BaseFont regularBf = loadUnicodeBaseFont("fonts/DejaVuSans.ttf", "fonts/LiberationSans-Regular.ttf");
        BaseFont boldBf = loadUnicodeBaseFont("fonts/LiberationSans-Bold.ttf", "fonts/DejaVuSans.ttf");
        BaseFont italicBf = loadUnicodeBaseFont("fonts/LiberationSans-Italic.ttf", "fonts/DejaVuSans.ttf");
        BaseFont monoBf = loadUnicodeBaseFont("fonts/LiberationMono-Regular.ttf", "fonts/DejaVuSans.ttf");

        Font titleFont = new Font(boldBf, 20, Font.NORMAL, new Color(23, 32, 51));
        Font subFont = new Font(regularBf, 10, Font.NORMAL, Color.DARK_GRAY);
        Font h1 = new Font(boldBf, 16, Font.NORMAL, new Color(23, 105, 170));
        Font h2 = new Font(boldBf, 13, Font.NORMAL, new Color(23, 32, 51));
        Font h3 = new Font(boldBf, 11, Font.NORMAL, new Color(23, 32, 51));
        Font body = new Font(regularBf, 10, Font.NORMAL, new Color(30, 30, 30));
        Font code = new Font(monoBf, 8, Font.NORMAL, new Color(30, 30, 30));
        Font quote = new Font(italicBf, 10, Font.NORMAL, new Color(70, 70, 70));

        Paragraph t = new Paragraph(title, titleFont);
        t.setSpacingAfter(4);
        document.add(t);
        Paragraph s = new Paragraph("AssetFlow documentation export", subFont);
        s.setSpacingAfter(14);
        document.add(s);

        boolean first = true;
        for (DocSection section : sections) {
            if (!first) {
                document.newPage();
            }
            first = false;
            renderMarkdown(document, section.markdown(), h1, h2, h3, body, code, quote);
        }

        document.close();
    }

    private void renderMarkdown(Document document, String md, Font h1, Font h2, Font h3, Font body, Font code, Font quote) throws DocumentException {
        String[] lines = md.replace("\r\n", "\n").split("\n");
        boolean inCode = false;
        StringBuilder codeBuf = new StringBuilder();
        List<String> listBuf = new ArrayList<>();
        boolean ordered = false;
        List<String> tableBuf = new ArrayList<>();

        for (int i = 0; i < lines.length; i++) {
            String line = lines[i];
            if (line.startsWith("```")) {
                if (inCode) {
                    flushCode(document, codeBuf.toString(), code);
                    codeBuf.setLength(0);
                    inCode = false;
                } else {
                    flushList(document, listBuf, ordered, body);
                    flushTable(document, tableBuf, body, h3);
                    inCode = true;
                }
                continue;
            }
            if (inCode) {
                codeBuf.append(line).append("\n");
                continue;
            }

            if (line.trim().matches("^\\|.*\\|$")) {
                flushList(document, listBuf, ordered, body);
                tableBuf.add(line);
                continue;
            } else {
                flushTable(document, tableBuf, body, h3);
            }

            String trimmed = line.trim();
            if (trimmed.isEmpty()) {
                flushList(document, listBuf, ordered, body);
                document.add(new Paragraph(" ", body));
                continue;
            }
            if (trimmed.startsWith("# ")) {
                flushList(document, listBuf, ordered, body);
                Paragraph p = new Paragraph(cleanInline(trimmed.substring(2)), h1);
                p.setSpacingBefore(6); p.setSpacingAfter(6);
                document.add(p);
                continue;
            }
            if (trimmed.startsWith("## ")) {
                flushList(document, listBuf, ordered, body);
                Paragraph p = new Paragraph(cleanInline(trimmed.substring(3)), h2);
                p.setSpacingBefore(8); p.setSpacingAfter(4);
                document.add(p);
                continue;
            }
            if (trimmed.startsWith("### ")) {
                flushList(document, listBuf, ordered, body);
                Paragraph p = new Paragraph(cleanInline(trimmed.substring(4)), h3);
                p.setSpacingBefore(6); p.setSpacingAfter(3);
                document.add(p);
                continue;
            }
            if (trimmed.startsWith("> ")) {
                flushList(document, listBuf, ordered, body);
                Paragraph p = new Paragraph(cleanInline(trimmed.substring(2)), quote);
                p.setIndentationLeft(12);
                p.setSpacingBefore(2); p.setSpacingAfter(4);
                document.add(p);
                continue;
            }
            if (trimmed.matches("^[-*]\\s+.*")) {
                if (!listBuf.isEmpty() && ordered) { flushList(document, listBuf, ordered, body); }
                ordered = false;
                listBuf.add(trimmed.substring(2).trim());
                continue;
            }
            if (trimmed.matches("^\\d+\\.\\s+.*")) {
                if (!listBuf.isEmpty() && !ordered) { flushList(document, listBuf, ordered, body); }
                ordered = true;
                listBuf.add(trimmed.replaceFirst("^\\d+\\.\\s+", ""));
                continue;
            }
            if (trimmed.equals("---")) {
                flushList(document, listBuf, ordered, body);
                Paragraph p = new Paragraph("______________________________________________", FontFactory.getFont(FontFactory.HELVETICA, 8, Color.LIGHT_GRAY));
                p.setSpacingBefore(2); p.setSpacingAfter(2);
                document.add(p);
                continue;
            }
            flushList(document, listBuf, ordered, body);
            Paragraph p = new Paragraph(cleanInline(trimmed), body);
            p.setSpacingAfter(3);
            document.add(p);
        }
        if (inCode) flushCode(document, codeBuf.toString(), code);
        flushList(document, listBuf, ordered, body);
        flushTable(document, tableBuf, body, h3);
    }

    private void flushCode(Document document, String codeText, Font codeFont) throws DocumentException {
        if (codeText == null || codeText.isBlank()) return;
        PdfPTable box = new PdfPTable(1);
        box.setWidthPercentage(100);
        PdfPCell cell = new PdfPCell();
        cell.setBackgroundColor(new Color(245, 247, 250));
        cell.setBorderColor(new Color(220, 225, 232));
        cell.setPadding(8);
        // Keep code readable; split lines
        for (String l : codeText.replace("\r", "").split("\n")) {
            Paragraph p = new Paragraph(l.length() == 0 ? " " : l, codeFont);
            p.setSpacingAfter(0);
            cell.addElement(p);
        }
        box.addCell(cell);
        box.setSpacingBefore(4);
        box.setSpacingAfter(6);
        document.add(box);
    }

    private void flushList(Document document, List<String> items, boolean ordered, Font body) throws DocumentException {
        if (items.isEmpty()) return;
        com.lowagie.text.List list = new com.lowagie.text.List(ordered ? com.lowagie.text.List.ORDERED : com.lowagie.text.List.UNORDERED, 10);
        list.setIndentationLeft(14);
        for (String item : items) {
            ListItem li = new ListItem(cleanInline(item), body);
            li.setSpacingAfter(2);
            list.add(li);
        }
        items.clear();
        document.add(list);
    }

    private void flushTable(Document document, List<String> rows, Font body, Font headerFont) throws DocumentException {
        if (rows.isEmpty()) return;
        List<List<String>> parsed = new ArrayList<>();
        for (String row : rows) {
            String r = row.trim();
            if (r.startsWith("|")) r = r.substring(1);
            if (r.endsWith("|")) r = r.substring(0, r.length() - 1);
            List<String> cells = new ArrayList<>();
            for (String c : r.split("\\|")) cells.add(cleanInline(c.trim()));
            // skip separator row
            boolean sep = true;
            for (String c : cells) { if (!c.replace(":", "").replace("-", "").trim().isEmpty()) { sep = false; break; } }
            if (!sep) parsed.add(cells);
        }
        rows.clear();
        if (parsed.isEmpty()) return;
        int cols = parsed.get(0).size();
        PdfPTable table = new PdfPTable(cols);
        table.setWidthPercentage(100);
        table.setSpacingBefore(4);
        table.setSpacingAfter(6);
        for (int i = 0; i < parsed.size(); i++) {
            List<String> row = parsed.get(i);
            for (int c = 0; c < cols; c++) {
                String val = c < row.size() ? row.get(c) : "";
                Font f = (i == 0) ? FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9, new Color(23, 32, 51)) : body;
                PdfPCell cell = new PdfPCell(new Phrase(val, f));
                cell.setPadding(4);
                if (i == 0) cell.setBackgroundColor(new Color(238, 244, 251));
                table.addCell(cell);
            }
        }
        document.add(table);
    }

    private BaseFont loadUnicodeBaseFont(String primary, String fallback) throws Exception {
        IOException last = null;
        for (String path : new String[]{primary, fallback}) {
            try (InputStream in = new ClassPathResource(path).getInputStream()) {
                byte[] bytes = in.readAllBytes();
                return BaseFont.createFont(path, BaseFont.IDENTITY_H, BaseFont.EMBEDDED, true, bytes, null);
            } catch (IOException e) {
                last = e;
            } catch (Exception e) {
                // try next
                last = new IOException("Failed to load font " + path + ": " + e.getMessage(), e);
            }
        }
        // last resort: builtin (may not support Greek)
        return BaseFont.createFont(BaseFont.HELVETICA, BaseFont.WINANSI, BaseFont.NOT_EMBEDDED);
    }

    private String cleanInline(String s) {
        if (s == null) return "";
        String out = s;
        // images ![alt](url) -> alt
        out = out.replaceAll("!\\[([^\\]]*)\\]\\(([^)]+)\\)", "$1");
        // links [text](url) -> text (url)
        out = out.replaceAll("\\[([^\\]]+)\\]\\(([^)]+)\\)", "$1 ($2)");
        // bold/italic/code markers
        out = out.replace("**", "").replace("__", "").replace("`", "");
        out = out.replaceAll("(?<!\\*)\\*(?!\\*)([^*]+)(?<!\\*)\\*(?!\\*)", "$1");
        out = out.replace("&nbsp;", " ");
        return out.trim();
    }
}
