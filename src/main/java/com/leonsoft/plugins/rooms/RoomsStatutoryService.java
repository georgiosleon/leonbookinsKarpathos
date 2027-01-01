package com.leonsoft.plugins.rooms;

import com.leonsoft.models.Asset;
import com.leonsoft.models.Booking;
import com.leonsoft.models.BookingStatus;
import com.leonsoft.repositories.AssetRepository;
import com.leonsoft.repositories.BookingRepository;
import com.leonsoft.services.BookingsUtils;
import com.leonsoft.services.StatutoryReportPlugin;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

/** Greek rooms-only statutory reports (AADE STR declarations and climate resilience fee). */
@Service
public class RoomsStatutoryService implements StatutoryReportPlugin {
    public static final String ASSET_TYPE = "rooms";
    public static final String PASS_THROUGH_NAME = "Climate fee";

    public record StrDeclarationRow(String bookingId, String assetId, String assetName, String amaNumber, String guestName, String guestId,
                                    LocalDate checkIn, LocalDate checkOut, Integer nights, BigDecimal grossRent, String platform, String status, String warnings) {}
    public record StrDeclarationReport(String month, LocalDate dueDate, long count, BigDecimal totalGrossRent, List<StrDeclarationRow> rows) {}

    public record ClimateFeeRow(String bookingId, String assetId, String assetName, String climateFeeType, LocalDate checkIn, LocalDate checkOut,
                                long nightsInMonth, BigDecimal nightlyRate, BigDecimal feeAmount) {}
    public record ClimateFeeReport(String month, LocalDate dueDate, long nightsInMonth, BigDecimal totalFee, List<ClimateFeeRow> rows) {}

    private final BookingRepository bookingRepository;
    private final AssetRepository assetRepository;
    private final RoomClimateFeePolicy climateFeePolicy;

    public RoomsStatutoryService(BookingRepository bookingRepository, AssetRepository assetRepository, RoomClimateFeePolicy climateFeePolicy) {
        this.bookingRepository = bookingRepository;
        this.assetRepository = assetRepository;
        this.climateFeePolicy = climateFeePolicy;
    }

    @Override
    public String assetType() { return ASSET_TYPE; }

    @Override
    public String passThroughName() { return PASS_THROUGH_NAME; }

    @Override
    public String passThroughCategoryCode() { return "CLIMATE_FEE"; }

    @Override
    public BigDecimal expectedNightlyAmount(Asset asset, Booking booking, LocalDate night) {
        BigDecimal rate = climateFeePolicy.nightlyRate(asset == null ? null : asset.getClimateFeeType(), night);
        return rate == null ? BigDecimal.ZERO : rate;
    }

    @Override
    public BigDecimal monthlyReportTotal(YearMonth month, String assetId) {
        return climateFee(month, assetId).totalFee();
    }

    @Override
    public List<StatutoryReportLink> reportLinks() {
        return List.of(
                new StatutoryReportLink("str-declarations", "AADE STR declarations",
                        "/api/v1/rooms/statutory/str-declarations", "/api/v1/rooms/statutory/str-declarations/pdf",
                        "Departures in selected month. Review missing AMA / guest ID / rent before submission."),
                new StatutoryReportLink("climate-fee", "Climate resilience fee",
                        "/api/v1/rooms/statutory/climate-fee", "/api/v1/rooms/statutory/climate-fee/pdf",
                        "Calculated by room climate-fee type and season, per night (season-crossing stays are handled).")
        );
    }

    public StrDeclarationReport strDeclarations(YearMonth month, String assetId) {
        LocalDate start = month.atDay(1);
        LocalDate end = month.atEndOfMonth();
        Map<String, Asset> assets = assetsById();
        List<StrDeclarationRow> rows = bookingRepository.findAllByOrderByStartDateAsc().stream()
                .filter(b -> b.getEndDate() != null && !b.getEndDate().isBefore(start) && !b.getEndDate().isAfter(end))
                .filter(b -> assetId == null || assetId.isBlank() || assetId.equals(b.getAssetId()))
                .map(b -> {
                    Asset room = assets.get(b.getAssetId());
                    String ama = room != null ? room.getAmaNumber() : null;
                    String id = b.getIdentification();
                    List<String> warns = new ArrayList<>();
                    if (ama == null || ama.isBlank()) warns.add("MISSING_AMA");
                    if (id == null || id.isBlank()) warns.add("MISSING_GUEST_ID");
                    if (b.getGrossTotal() == null) warns.add("MISSING_RENT");
                    return new StrDeclarationRow(b.getId(), b.getAssetId(), room != null ? room.getName() : b.getAssetId(), ama,
                            b.getName(), id, b.getStartDate(), b.getEndDate(), b.getNumOfNights(),
                            BookingsUtils.normalizeMoney(b.getGrossTotal()), b.getPlatformReservationId(),
                            b.getStatus() == null ? null : b.getStatus().getValue(), String.join(",", warns));
                }).toList();
        BigDecimal total = rows.stream().map(StrDeclarationRow::grossRent).filter(Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return new StrDeclarationReport(month.toString(), month.plusMonths(1).atDay(20), rows.size(),
                BookingsUtils.normalizeMoney(total), rows);
    }

    public ClimateFeeReport climateFee(YearMonth month, String assetId) {
        LocalDate start = month.atDay(1);
        LocalDate end = month.atEndOfMonth();
        Map<String, Asset> assets = assetsById();
        List<ClimateFeeRow> rows = new ArrayList<>();
        for (Booking b : bookingRepository.findAllByOrderByStartDateAsc()) {
            if (b.getStartDate() == null || b.getEndDate() == null) continue;
            if (b.getStatus() != null && !BookingStatus.isBookable(b.getStatus())) continue;
            if (assetId != null && !assetId.isBlank() && !assetId.equals(b.getAssetId())) continue;
            LocalDate overlapStart = b.getStartDate().isAfter(start) ? b.getStartDate() : start;
            LocalDate overlapEnd = b.getEndDate().isBefore(end.plusDays(1)) ? b.getEndDate() : end.plusDays(1);
            long nightsInMonth = ChronoUnit.DAYS.between(overlapStart, overlapEnd);
            if (nightsInMonth <= 0) continue;
            Asset room = assets.get(b.getAssetId());
            String type = room != null ? room.getClimateFeeType() : "APARTMENT_ROOM";
            BigDecimal fee = BigDecimal.ZERO;
            for (LocalDate d = overlapStart; d.isBefore(overlapEnd); d = d.plusDays(1)) {
                BigDecimal rate = climateFeePolicy.nightlyRate(type, d);
                fee = fee.add(rate == null ? BigDecimal.ZERO : rate);
            }
            fee = BookingsUtils.normalizeMoney(fee);
            BigDecimal nightly = BookingsUtils.normalizeMoney(fee.divide(BigDecimal.valueOf(nightsInMonth), 2, java.math.RoundingMode.HALF_UP));
            rows.add(new ClimateFeeRow(b.getId(), b.getAssetId(), room != null ? room.getName() : b.getAssetId(), type,
                    b.getStartDate(), b.getEndDate(), nightsInMonth, nightly, fee));
        }
        BigDecimal total = rows.stream().map(ClimateFeeRow::feeAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
        long nights = rows.stream().mapToLong(ClimateFeeRow::nightsInMonth).sum();
        return new ClimateFeeReport(month.toString(), month.plusMonths(1).atEndOfMonth(), nights,
                BookingsUtils.normalizeMoney(total), rows);
    }

    private Map<String, Asset> assetsById() {
        return assetRepository.findAllOrderedForDisplay().stream()
                .collect(Collectors.toMap(Asset::getId, r -> r, (a, b) -> a));
    }
}
