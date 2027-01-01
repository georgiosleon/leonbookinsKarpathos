package com.leonsoft.services;

import com.leonsoft.models.BookingStatus;
import com.leonsoft.models.Asset;
import com.lowagie.text.Document;
import com.lowagie.text.DocumentException;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.pdf.BaseFont;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import jakarta.servlet.http.HttpServletResponse;
import java.awt.Color;
import java.io.IOException;
import java.io.InputStream;
import java.text.NumberFormat;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Currency;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;

@SuppressWarnings("PMD.LooseCoupling")
public class BookingsPDFExporter {
    private static final List<String> BOOKING_HEADERS = List.of(
            "status", "arrival", "departure", "resource", "name", "agency",
            "guests", "nights", "climateFeePerNight", "charge", "received", "climateFee", "rentalSubTotal", "balance");

    private final List<BookingReportView> bookings;
    private final List<Asset> resources;
    private final String resourceType;
    private final LocalDate startDate;
    private final LocalDate endDate;
    private final String agencyFilter;
    private final String customerTypeFilter;
    private final String nameFilter;
    private final String paymentStatusFilter;
    private final Locale locale;
    private final DateTimeFormatter dateFormatter;
    private final NumberFormat moneyFormat;
    private BaseFont reportBaseFont;

    public BookingsPDFExporter(
          List<BookingReportView> bookings,
          List<Asset> resources,
          String resourceType,
          LocalDate startDate,
          LocalDate endDate,
          String agencyFilter,
          String customerTypeFilter,
          String nameFilter,
          String paymentStatusFilter,
          Locale locale) {
        this.bookings = bookings;
        this.resources = resources;
        this.resourceType = resourceType;
        this.startDate = startDate;
        this.endDate = endDate;
        this.agencyFilter = agencyFilter == null ? "" : agencyFilter;
        this.customerTypeFilter = customerTypeFilter == null ? "" : customerTypeFilter;
        this.nameFilter = nameFilter == null ? "" : nameFilter;
        this.paymentStatusFilter = paymentStatusFilter == null ? "" : paymentStatusFilter;
        this.locale = locale;
        this.dateFormatter = DateTimeFormatter.ofPattern(datePattern(locale), locale);
        this.moneyFormat = NumberFormat.getCurrencyInstance(locale);
        this.moneyFormat.setCurrency(Currency.getInstance("EUR"));
    }

    public void export(HttpServletResponse response) throws DocumentException, IOException {
        reportBaseFont = createReportBaseFont();
        try (Document document = new Document(PageSize.A4.rotate(), 20, 20, 24, 20)) {
            PdfWriter.getInstance(document, response.getOutputStream());
            document.open();
            Font titleFont = reportFont(14);
            Paragraph title = new Paragraph(
                  text("title") + " — " + text(resourceType) + " — "
                        + dateFormatter.format(startDate) + " – " + dateFormatter.format(endDate),
                  titleFont);
            title.setSpacingAfter(4);
            document.add(title);
            addFilterLine(document);

            addSummary(document);
            addResourceSummary(document);
            addAgencySummary(document);
            addCustomerTypeSummary(document);
            addBookings(document);
        }
    }

    private void addFilterLine(Document document) throws DocumentException {
        StringBuilder sb = new StringBuilder();
        sb.append(text("agency")).append(": ").append(agencyFilterLabel());
        sb.append("    ").append(text("customerType")).append(": ").append(customerTypeFilterLabel());
        sb.append("    ").append(text("paymentStatus")).append(": ").append(paymentStatusFilterLabel());
        if (!nameFilter.isBlank()) {
            sb.append("    ").append(text("name")).append(": ").append(nameFilter);
        }
        Paragraph p = new Paragraph(sb.toString(), reportFont(8));
        p.setSpacingAfter(8);
        document.add(p);
    }

    private String agencyFilterLabel() {
        if (agencyFilter.isBlank()) return text("all");
        if ("__none__".equals(agencyFilter)) return text("unspecified");
        return agency(agencyFilter);
    }

    private String customerTypeFilterLabel() {
        if (customerTypeFilter.isBlank()) return text("all");
        if ("__none__".equals(customerTypeFilter)) return text("unspecified");
        return customerTypeFilter;
    }

    private String paymentStatusFilterLabel() {
        if (paymentStatusFilter.isBlank()) return text("all");
        return switch (paymentStatusFilter) {
            case "unpaid" -> text("paymentStatus.unpaid");
            case "partial" -> text("paymentStatus.partial");
            case "paid" -> text("paymentStatus.paid");
            default -> paymentStatusFilter;
        };
    }

    private void addSummary(Document document) throws DocumentException {
        List<BookingReportView> bookable = bookings.stream().filter(this::isBookable).toList();
        long cancelled = bookings.stream().filter(booking -> BookingStatus.isCancelled(booking.status())).count();
        int guests = sumInt(bookable, BookingReportView::numOfGuests);
        int nights = sumInt(bookable, BookingReportView::numOfNights);

        PdfPTable summary = new PdfPTable(10);
        summary.setWidthPercentage(100);
        summary.setWidths(new float[] {10, 10, 8, 8, 11, 11, 10, 10, 11, 11});
        addSummaryCell(summary, text("bookings"), String.valueOf(bookings.size()));
        addSummaryCell(summary, text("cancelledBookings"), String.valueOf(cancelled));
        addSummaryCell(summary, text("guests"), String.valueOf(guests));
        addSummaryCell(summary, text("nights"), String.valueOf(nights));
        addSummaryCell(summary, text("charge"), formatMoney(sum(bookable, BookingReportView::charge)));
        addSummaryCell(summary, text("received"), formatMoney(sum(bookable, BookingReportView::received)));
        addSummaryCell(summary, text("commission"), formatMoney(sum(bookable, BookingReportView::commission)));
        addSummaryCell(summary, text("climateFee"), formatMoney(sum(bookable, BookingReportView::climateFee)));
        addSummaryCell(summary, text("rentalSubTotal"), formatMoney(sum(bookable, BookingReportView::rentalSubTotal)));
        addSummaryCell(summary, text("balance"), formatMoney(sum(bookable, BookingReportView::balance)));
        document.add(summary);

        Font noteFont = reportFont(8);
        Paragraph note = new Paragraph(text("activePaid") + ": " + bookable.size()
              + "    " + text("cancelledExcluded"), noteFont);
        note.setSpacingAfter(10);
        document.add(note);
    }

    private void addResourceSummary(Document document) throws DocumentException {
        addGroupSummary(document, text("byResource"), text(resourceType), resources.stream()
                .map(r -> new GroupRow(r.getId(), r.getName()))
                .toList(), BookingReportView::assetId);
    }

    private void addAgencySummary(Document document) throws DocumentException {
        Map<String, String> groups = new LinkedHashMap<>();
        for (BookingReportView b : bookings) {
            String key = (b.agency() == null || b.agency().isBlank()) ? "__none__" : b.agency();
            groups.putIfAbsent(key, "__none__".equals(key) ? text("unspecified") : agency(b.agency()));
        }
        List<GroupRow> rows = groups.entrySet().stream()
                .map(e -> new GroupRow(e.getKey(), e.getValue()))
                .sorted(Comparator.comparing((GroupRow r) -> "__none__".equals(r.key()) ? 1 : 0)
                        .thenComparing(GroupRow::label, String.CASE_INSENSITIVE_ORDER))
                .toList();
        addGroupSummary(document, text("byAgency"), text("agency"), rows,
                b -> (b.agency() == null || b.agency().isBlank()) ? "__none__" : b.agency());
    }

    private void addCustomerTypeSummary(Document document) throws DocumentException {
        Map<String, String> groups = new LinkedHashMap<>();
        for (BookingReportView b : bookings) {
            String key = (b.customerTypeName() == null || b.customerTypeName().isBlank()) ? "__none__" : b.customerTypeName();
            groups.putIfAbsent(key, "__none__".equals(key) ? text("unspecified") : b.customerTypeName());
        }
        List<GroupRow> rows = groups.entrySet().stream()
                .map(e -> new GroupRow(e.getKey(), e.getValue()))
                .sorted(Comparator.comparing((GroupRow r) -> "__none__".equals(r.key()) ? 1 : 0)
                        .thenComparing(GroupRow::label, String.CASE_INSENSITIVE_ORDER))
                .toList();
        addGroupSummary(document, text("byCustomerType"), text("customerType"), rows,
                b -> (b.customerTypeName() == null || b.customerTypeName().isBlank()) ? "__none__" : b.customerTypeName());
    }

    private void addGroupSummary(Document document, String headingText, String firstColumn, List<GroupRow> groups,
                                 Function<BookingReportView, String> keyFn) throws DocumentException {
        Paragraph heading = new Paragraph(headingText, reportFont(10));
        heading.setSpacingAfter(4);
        document.add(heading);

        PdfPTable table = new PdfPTable(10);
        table.setWidthPercentage(100);
        table.setWidths(new float[] {20, 8, 8, 8, 11, 11, 10, 10, 11, 11});
        addHeader(table, List.of(
              firstColumn, text("bookings"), text("guests"), text("nights"),
              text("charge"), text("received"), text("commission"), text("climateFee"), text("rentalSubTotal"), text("balance")));

        List<BookingReportView> bookable = bookings.stream().filter(this::isBookable).toList();
        for (GroupRow group : groups) {
            List<BookingReportView> rows = bookable.stream()
                  .filter(b -> group.key().equals(keyFn.apply(b)))
                  .toList();
            addDataRow(table, group.label(), rows);
        }
        // total row
        addTotalRow(table, text("total"), bookable);

        table.setHeaderRows(1);
        document.add(table);
        document.add(new Paragraph(" "));
    }

    private void addDataRow(PdfPTable table, String label, List<BookingReportView> rows) {
        addCell(table, label, reportFont(8), Element.ALIGN_LEFT);
        addCell(table, String.valueOf(rows.size()), reportFont(8), Element.ALIGN_RIGHT);
        addCell(table, String.valueOf(sumInt(rows, BookingReportView::numOfGuests)), reportFont(8), Element.ALIGN_RIGHT);
        addCell(table, String.valueOf(sumInt(rows, BookingReportView::numOfNights)), reportFont(8), Element.ALIGN_RIGHT);
        addCell(table, formatMoney(sum(rows, BookingReportView::charge)), reportFont(8), Element.ALIGN_RIGHT);
        addCell(table, formatMoney(sum(rows, BookingReportView::received)), reportFont(8), Element.ALIGN_RIGHT);
        addCell(table, formatMoney(sum(rows, BookingReportView::commission)), reportFont(8), Element.ALIGN_RIGHT);
        addCell(table, formatMoney(sum(rows, BookingReportView::climateFee)), reportFont(8), Element.ALIGN_RIGHT);
        addCell(table, formatMoney(sum(rows, BookingReportView::rentalSubTotal)), reportFont(8), Element.ALIGN_RIGHT);
        addCell(table, formatMoney(sum(rows, BookingReportView::balance)), reportFont(8), Element.ALIGN_RIGHT);
    }

    private void addTotalRow(PdfPTable table, String label, List<BookingReportView> rows) {
        Font font = reportFont(8, true);
        addCell(table, label, font, Element.ALIGN_LEFT);
        addCell(table, String.valueOf(rows.size()), font, Element.ALIGN_RIGHT);
        addCell(table, String.valueOf(sumInt(rows, BookingReportView::numOfGuests)), font, Element.ALIGN_RIGHT);
        addCell(table, String.valueOf(sumInt(rows, BookingReportView::numOfNights)), font, Element.ALIGN_RIGHT);
        addCell(table, formatMoney(sum(rows, BookingReportView::charge)), font, Element.ALIGN_RIGHT);
        addCell(table, formatMoney(sum(rows, BookingReportView::received)), font, Element.ALIGN_RIGHT);
        addCell(table, formatMoney(sum(rows, BookingReportView::commission)), font, Element.ALIGN_RIGHT);
        addCell(table, formatMoney(sum(rows, BookingReportView::climateFee)), font, Element.ALIGN_RIGHT);
        addCell(table, formatMoney(sum(rows, BookingReportView::rentalSubTotal)), font, Element.ALIGN_RIGHT);
        addCell(table, formatMoney(sum(rows, BookingReportView::balance)), font, Element.ALIGN_RIGHT);
    }

    private void addBookings(Document document) throws DocumentException {
        Paragraph heading = new Paragraph(text("bookingsInPeriod"), reportFont(10));
        heading.setSpacingAfter(4);
        document.add(heading);

        PdfPTable table = new PdfPTable(BOOKING_HEADERS.size());
        table.setWidthPercentage(100);
        table.setWidths(new float[] {7, 7, 7, 9, 11, 9, 5, 5, 7, 7, 7, 7, 7, 7});
        addHeader(table, BOOKING_HEADERS.stream()
              .map(key -> "resource".equals(key) ? text(resourceType) : text(key))
              .toList());
        table.setHeaderRows(1);

        if (bookings.isEmpty()) {
            PdfPCell empty = new PdfPCell(new Phrase(text("noBookings"), reportFont(8)));
            empty.setColspan(BOOKING_HEADERS.size());
            empty.setPadding(5);
            table.addCell(empty);
        } else {
            Font font = reportFont(7);
            for (BookingReportView booking : bookings) {
                addCell(table, status(booking.status()), font, Element.ALIGN_LEFT);
                addCell(table, formatBookingDate(booking.startDate()), font, Element.ALIGN_LEFT);
                addCell(table, formatBookingDate(booking.endDate()), font, Element.ALIGN_LEFT);
                addCell(table, booking.assetName(), font, Element.ALIGN_LEFT);
                addCell(table, booking.name(), font, Element.ALIGN_LEFT);
                addCell(table, agency(booking.agency()), font, Element.ALIGN_LEFT);
                addCell(table, String.valueOf(Objects.requireNonNullElse(booking.numOfGuests(), 0)), font, Element.ALIGN_RIGHT);
                addCell(table, String.valueOf(Objects.requireNonNullElse(booking.numOfNights(), 0)), font, Element.ALIGN_RIGHT);
                double nights = Objects.requireNonNullElse(booking.numOfNights(), 0);
                double nightlyRate = nights > 0 ? number(booking.climateFee()) / nights : 0.0;
                addCell(table, formatMoney(nightlyRate), font, Element.ALIGN_RIGHT);
                addCell(table, formatMoney(number(booking.charge())), font, Element.ALIGN_RIGHT);
                addCell(table, formatMoney(number(booking.received())), font, Element.ALIGN_RIGHT);
                addCell(table, formatMoney(number(booking.climateFee())), font, Element.ALIGN_RIGHT);
                addCell(table, formatMoney(number(booking.rentalSubTotal())), font, Element.ALIGN_RIGHT);
                addCell(table, formatMoney(number(booking.balance())), font, Element.ALIGN_RIGHT);
            }
        }
        document.add(table);
    }

    private void addHeader(PdfPTable table, List<String> labels) {
        Font font = reportFont(8, true);
        for (String label : labels) {
            PdfPCell cell = new PdfPCell(new Phrase(label, font));
            cell.setBackgroundColor(new Color(235, 239, 245));
            cell.setPadding(4);
            table.addCell(cell);
        }
    }

    private void addSummaryCell(PdfPTable table, String label, String value) {
        PdfPCell cell = new PdfPCell();
        cell.addElement(new Paragraph(label, reportFont(7)));
        cell.addElement(new Paragraph(value, reportFont(9)));
        cell.setPadding(4);
        table.addCell(cell);
    }

    private static void addCell(PdfPTable table, String value, Font font, int alignment) {
        PdfPCell cell = new PdfPCell(new Phrase(value == null ? "" : value, font));
        cell.setHorizontalAlignment(alignment);
        cell.setPadding(3);
        table.addCell(cell);
    }

    private String formatMoney(double value) {
        return moneyFormat.format(value);
    }

    private String formatBookingDate(LocalDate value) {
        return value == null ? "" : dateFormatter.format(value);
    }

    private String status(String value) {
        return ReportMessages.status(locale, value);
    }

    private String agency(String value) {
        return ReportMessages.agencyLabel(locale, value);
    }

    private String text(String key) {
        return ReportMessages.text(locale, key.startsWith("status.") ? key : "report." + key);
    }

    private boolean isBookable(BookingReportView booking) {
        return BookingStatus.isBookable(booking.status());
    }

    private static double sum(List<BookingReportView> rows, Function<BookingReportView, java.math.BigDecimal> getter) {
        return rows.stream().map(getter).filter(Objects::nonNull).mapToDouble(java.math.BigDecimal::doubleValue).sum();
    }

    private static double number(java.math.BigDecimal value) {
        return value == null ? 0 : value.doubleValue();
    }

    private static int sumInt(List<BookingReportView> rows, Function<BookingReportView, Integer> getter) {
        return rows.stream().map(getter).filter(Objects::nonNull).mapToInt(Integer::intValue).sum();
    }

    private static String datePattern(Locale locale) {
        return switch (locale.getLanguage()) {
            case "de", "da" -> "dd.MM.yyyy";
            case "nl" -> "dd-MM-yyyy";
            default -> "dd/MM/yyyy";
        };
    }

    private Font reportFont(float size) {
        return reportFont(size, false);
    }

    private Font reportFont(float size, boolean bold) {
        return new Font(reportBaseFont, size, bold ? Font.BOLD : Font.NORMAL, Color.BLACK);
    }

    private static BaseFont createReportBaseFont() throws DocumentException, IOException {
        try (InputStream fontStream = BookingsPDFExporter.class.getResourceAsStream("/fonts/DejaVuSans.ttf")) {
            if (fontStream == null) {
                throw new IOException("Bundled PDF font not found: /fonts/DejaVuSans.ttf");
            }
            return BaseFont.createFont(
                  "DejaVuSans.ttf",
                  BaseFont.IDENTITY_H,
                  BaseFont.EMBEDDED,
                  true,
                  fontStream.readAllBytes(),
                  null);
        }
    }

    private record GroupRow(String key, String label) {}
}
