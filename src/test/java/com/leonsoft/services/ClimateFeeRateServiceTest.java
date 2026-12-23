package com.leonsoft.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.leonsoft.models.PassThroughRule;
import com.leonsoft.repositories.PassThroughRuleRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class ClimateFeeRateServiceTest {

    private final ClimateFeeRateService service = new ClimateFeeRateService();

    @Test
    void nightlyRateUsesSeasonAndType() {
        assertEquals(new BigDecimal("2.00"), service.nightlyRate("APARTMENT_ROOM", LocalDate.of(2026, 3, 1))); // low season
        assertEquals(new BigDecimal("8.00"), service.nightlyRate("APARTMENT_ROOM", LocalDate.of(2026, 8, 1))); // high season
        assertEquals(new BigDecimal("2.00"), service.nightlyRate("DETACHED_LT_80", LocalDate.of(2026, 1, 10)));
        assertEquals(new BigDecimal("8.00"), service.nightlyRate("DETACHED_LT_80", LocalDate.of(2026, 7, 10)));
        assertEquals(new BigDecimal("4.00"), service.nightlyRate("DETACHED_GT_80", LocalDate.of(2026, 2, 10)));
        assertEquals(new BigDecimal("15.00"), service.nightlyRate("DETACHED_GT_80", LocalDate.of(2026, 6, 10)));
        // default type
        assertEquals(new BigDecimal("2.00"), service.nightlyRate(null, LocalDate.of(2026, 3, 1)));
    }

    @Test
    void totalForStaySumsPerNightAndHandlesSeasonCrossing() {
        // 3 nights in March (low season), apartment: 2+2+2 = 6
        assertEquals(new BigDecimal("6.00"),
                service.totalForStay("APARTMENT_ROOM", LocalDate.of(2026, 3, 8), LocalDate.of(2026, 3, 11)));

        // Season crossing Mar 30-Apr 2 (end exclusive): Mar30 low(2), Mar31 low(2), Apr1 high(8) = 12
        assertEquals(new BigDecimal("12.00"),
                service.totalForStay("APARTMENT_ROOM", LocalDate.of(2026, 3, 30), LocalDate.of(2026, 4, 2)));

        // Detached > 80 sqm crossing: Mar31 low(4), Apr1 high(15) = 19
        assertEquals(new BigDecimal("19.00"),
                service.totalForStay("DETACHED_GT_80", LocalDate.of(2026, 3, 31), LocalDate.of(2026, 4, 2)));
    }

    @Test
    void nightlyRateUsesEditableRulesWhenConfigured() {
        PassThroughRuleRepository repo = mock(PassThroughRuleRepository.class);
        PassThroughRule high = rule("APARTMENT_ROOM", "04-01", "10-31", "9.50");
        PassThroughRule low = rule("APARTMENT_ROOM", "11-01", "03-31", "3.00");
        when(repo.findByActiveTrueOrderByDisplayOrderAsc()).thenReturn(List.of(high, low));
        ClimateFeeRateService service = new ClimateFeeRateService(repo);

        assertEquals(new BigDecimal("9.50"), service.nightlyRate("APARTMENT_ROOM", LocalDate.of(2026, 8, 1)));
        assertEquals(new BigDecimal("3.00"), service.nightlyRate(null, LocalDate.of(2026, 2, 1)));
        assertEquals(new BigDecimal("0.00"), service.nightlyRate("DETACHED_GT_80", LocalDate.of(2026, 8, 1)));
    }

    private static PassThroughRule rule(String roomType, String start, String end, String amount) {
        PassThroughRule r = new PassThroughRule();
        r.setName("Climate fee");
        r.setActive(true);
        r.setAppliesToRoomType(roomType);
        r.setSeasonStartMmdd(start);
        r.setSeasonEndMmdd(end);
        r.setUnit("PER_NIGHT");
        r.setAmountPerNight(new BigDecimal(amount));
        return r;
    }

    @Test
    void totalForStayReturnsZeroForInvalidRange() {
        assertEquals(new BigDecimal("0.00"), service.totalForStay("APARTMENT_ROOM", null, LocalDate.of(2026, 4, 2)));
        assertEquals(new BigDecimal("0.00"), service.totalForStay("APARTMENT_ROOM", LocalDate.of(2026, 4, 2), null));
        assertEquals(new BigDecimal("0.00"), service.totalForStay("APARTMENT_ROOM", LocalDate.of(2026, 4, 2), LocalDate.of(2026, 4, 2)));
        assertEquals(new BigDecimal("0.00"), service.totalForStay("APARTMENT_ROOM", LocalDate.of(2026, 4, 3), LocalDate.of(2026, 4, 2)));
    }
}
