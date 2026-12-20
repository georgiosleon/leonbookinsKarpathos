package com.leonsoft.services;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.Month;
import org.junit.jupiter.api.Test;

class ClimateFeeRateServiceTest {

    private final ClimateFeeRateService service = new ClimateFeeRateService();

    @Test
    void returnsZeroForNullDate() {
        assertEquals(BigDecimal.ZERO, service.nightlyRate("APARTMENT_ROOM", null));
    }

    @Test
    void usesHighSeasonRatesForAprilToOctober() {
        assertEquals(new BigDecimal("15.00"), service.nightlyRate("DETACHED_GT_80", LocalDate.of(2026, Month.APRIL, 1)));
        assertEquals(new BigDecimal("15.00"), service.nightlyRate("DETACHED_GT_80", LocalDate.of(2026, Month.OCTOBER, 31)));
        assertEquals(new BigDecimal("8.00"), service.nightlyRate("APARTMENT_ROOM", LocalDate.of(2026, Month.JULY, 10)));
        assertEquals(new BigDecimal("8.00"), service.nightlyRate("DETACHED_LT_80", LocalDate.of(2026, Month.AUGUST, 1)));
    }

    @Test
    void usesLowSeasonRatesOutsideAprilToOctober() {
        assertEquals(new BigDecimal("4.00"), service.nightlyRate("DETACHED_GT_80", LocalDate.of(2026, Month.MARCH, 31)));
        assertEquals(new BigDecimal("4.00"), service.nightlyRate("DETACHED_GT_80", LocalDate.of(2026, Month.NOVEMBER, 1)));
        assertEquals(new BigDecimal("2.00"), service.nightlyRate("APARTMENT_ROOM", LocalDate.of(2026, Month.JANUARY, 5)));
        assertEquals(new BigDecimal("2.00"), service.nightlyRate(null, LocalDate.of(2026, Month.DECEMBER, 20)));
    }
}
