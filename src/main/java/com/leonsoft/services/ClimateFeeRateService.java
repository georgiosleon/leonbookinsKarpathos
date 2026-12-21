package com.leonsoft.services;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.Month;
import org.springframework.stereotype.Service;

@Service
public class ClimateFeeRateService {
    public BigDecimal nightlyRate(String climateFeeType, LocalDate date) {
        if (date == null) return BigDecimal.ZERO;
        boolean highSeason = isHighSeason(date.getMonth());
        String type = climateFeeType == null ? "APARTMENT_ROOM" : climateFeeType;
        if ("DETACHED_GT_80".equals(type)) return highSeason ? new BigDecimal("15.00") : new BigDecimal("4.00");
        // APARTMENT_ROOM and DETACHED_LT_80
        return highSeason ? new BigDecimal("8.00") : new BigDecimal("2.00");
    }

    public BigDecimal totalForStay(String climateFeeType, LocalDate startInclusive, LocalDate endExclusive) {
        if (startInclusive == null || endExclusive == null || !endExclusive.isAfter(startInclusive)) {
            return BigDecimal.ZERO.setScale(2);
        }
        BigDecimal total = BigDecimal.ZERO;
        for (LocalDate d = startInclusive; d.isBefore(endExclusive); d = d.plusDays(1)) {
            total = total.add(nightlyRate(climateFeeType, d));
        }
        return BookingsUtils.normalizeMoney(total);
    }

    public boolean isHighSeason(Month month) {
        int m = month.getValue();
        return m >= 4 && m <= 10; // Apr-Oct
    }
}
