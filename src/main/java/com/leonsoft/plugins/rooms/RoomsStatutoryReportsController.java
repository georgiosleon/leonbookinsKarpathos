package com.leonsoft.plugins.rooms;

import com.leonsoft.services.SimpleTablePdfExporter;
import java.io.IOException;
import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Rooms-only statutory JSON and PDF reports. */
@RestController
@RequestMapping("/api/v1/rooms/statutory")
public class RoomsStatutoryReportsController {
    private final RoomsStatutoryService service;

    public RoomsStatutoryReportsController(RoomsStatutoryService service) {
        this.service = service;
    }

    @GetMapping(path = "/str-declarations", produces = MediaType.APPLICATION_JSON_VALUE)
    public RoomsStatutoryService.StrDeclarationReport strDeclarations(
            @RequestParam @DateTimeFormat(pattern = "yyyy-MM") YearMonth month,
            @RequestParam(required = false) String assetId) {
        return service.strDeclarations(month, assetId);
    }

    @GetMapping(path = "/climate-fee", produces = MediaType.APPLICATION_JSON_VALUE)
    public RoomsStatutoryService.ClimateFeeReport climateFee(
            @RequestParam @DateTimeFormat(pattern = "yyyy-MM") YearMonth month,
            @RequestParam(required = false) String assetId) {
        return service.climateFee(month, assetId);
    }

    @GetMapping(path = "/str-declarations/pdf")
    public void strDeclarationsPdf(@RequestParam @DateTimeFormat(pattern = "yyyy-MM") YearMonth month,
                                   @RequestParam(required = false) String assetId,
                                   jakarta.servlet.http.HttpServletResponse response) throws IOException {
        RoomsStatutoryService.StrDeclarationReport report = service.strDeclarations(month, assetId);
        response.setContentType("application/pdf");
        response.setHeader("Content-Disposition", "attachment; filename=str-declarations-" + month + ".pdf");
        List<List<String>> rows = report.rows().stream().map(r -> List.of(
                s(r.assetName()), s(r.amaNumber()), s(r.guestName()), s(r.guestId()), s(r.checkIn()), s(r.checkOut()),
                s(r.nights()), m(r.grossRent()), s(r.status()), friendlyWarnings(r.warnings())
        )).toList();
        long totalNights = report.rows().stream().mapToLong(r -> r.nights() == null ? 0 : r.nights()).sum();
        long warningRows = report.rows().stream().filter(r -> r.warnings() != null && !r.warnings().isBlank()).count();
        List<String> totals = List.of("Total", "", "", "", "", "", s(totalNights), m(report.totalGrossRent()), "",
                warningRows == 0 ? "No warnings" : warningRows + " warning row(s)");
        new SimpleTablePdfExporter(
                "AADE STR declarations " + month + " (due " + report.dueDate() + ")",
                "Departures in selected month. Review missing AMA / guest ID / rent before submission.",
                List.of("Property", "AMA", "Guest", "ID/Passport", "Arrival", "Departure", "Nights",
                        "Gross charged (incl. climate fee)", "Status", "Warnings"),
                rows, totals, List.of()
        ).export(response);
    }

    @GetMapping(path = "/climate-fee/pdf")
    public void climateFeePdf(@RequestParam @DateTimeFormat(pattern = "yyyy-MM") YearMonth month,
                              @RequestParam(required = false) String assetId,
                              jakarta.servlet.http.HttpServletResponse response) throws IOException {
        RoomsStatutoryService.ClimateFeeReport report = service.climateFee(month, assetId);
        response.setContentType("application/pdf");
        response.setHeader("Content-Disposition", "attachment; filename=climate-fee-" + month + ".pdf");
        List<List<String>> rows = report.rows().stream().map(r -> List.of(
                s(r.assetName()), friendlyClimateType(r.climateFeeType()), s(r.checkIn()), s(r.checkOut()),
                s(r.nightsInMonth()), m(r.nightlyRate()), m(r.feeAmount())
        )).toList();
        List<String> totals = List.of("Total", "", "", "", s(report.nightsInMonth()), "", m(report.totalFee()));
        new SimpleTablePdfExporter(
                "Climate resilience fee " + month + " (due " + report.dueDate() + ")",
                "Calculated by room climate-fee type and season, per night (season-crossing stays are handled).",
                List.of("Property", "Type", "Arrival", "Departure", "Nights in month", "Nightly rate", "Fee amount"),
                rows, totals, List.of()
        ).export(response);
    }

    private static String s(Object v) { return v == null ? "" : String.valueOf(v); }
    private static String m(BigDecimal v) { return v == null ? "0.00" : v.toPlainString(); }

    private static String friendlyWarnings(String warnings) {
        if (warnings == null || warnings.isBlank()) return "";
        List<String> out = new ArrayList<>();
        for (String code : warnings.split(",")) {
            String c = code == null ? "" : code.trim();
            if (c.isEmpty()) continue;
            out.add(switch (c) {
                case "MISSING_AMA" -> "Missing AMA";
                case "MISSING_GUEST_ID" -> "Missing guest ID";
                case "MISSING_RENT" -> "Missing rent";
                default -> c;
            });
        }
        return String.join(", ", out);
    }

    private static String friendlyClimateType(String type) {
        if (type == null || type.isBlank()) return "";
        return switch (type) {
            case "APARTMENT_ROOM" -> "Apartment / room";
            case "DETACHED_LT_80" -> "Detached house <= 80 sqm";
            case "DETACHED_GT_80" -> "Detached house > 80 sqm";
            default -> type;
        };
    }
}
