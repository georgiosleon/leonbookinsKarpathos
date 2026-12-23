package com.leonsoft.services;

import com.leonsoft.models.PassThroughRule;
import com.leonsoft.repositories.PassThroughRuleRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.Month;
import java.util.List;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

@Service
public class ClimateFeeRateService {
    private static final String CLIMATE_FEE_NAME = "Climate fee";
    private final PassThroughRuleRepository ruleRepository;

    // Kept for unit tests that verify the built-in schedule fallback.
    public ClimateFeeRateService() { this(null); }

    @Autowired
    public ClimateFeeRateService(PassThroughRuleRepository ruleRepository) {
        this.ruleRepository = ruleRepository;
    }

    public BigDecimal nightlyRate(String climateFeeType, LocalDate date) {
        if (date == null) return BigDecimal.ZERO;
        String type = climateFeeType == null || climateFeeType.isBlank() ? "APARTMENT_ROOM" : climateFeeType;
        BigDecimal fromRules = nightlyRateFromRules(type, date);
        if (fromRules != null) return fromRules;
        return fallbackNightlyRate(type, date);
    }

    /**
     * Reads the editable pass-through rules so auto-calc, the Climate fee report,
     * and PDF exports always use the same rates. Falls back to the statutory
     * schedule only when no active climate fee rules are configured.
     */
    private BigDecimal nightlyRateFromRules(String type, LocalDate date) {
        if (ruleRepository == null) return null;
        List<PassThroughRule> rules = ruleRepository.findByActiveTrueOrderByDisplayOrderAsc();
        boolean hasClimateRules = false;
        BigDecimal rate = BigDecimal.ZERO;
        for (PassThroughRule rule : rules) {
            if (!CLIMATE_FEE_NAME.equalsIgnoreCase(rule.getName()) || !"PER_NIGHT".equalsIgnoreCase(rule.getUnit())) continue;
            hasClimateRules = true;
            String appliesTo = rule.getAppliesToRoomType();
            if (appliesTo != null && !appliesTo.isBlank() && !appliesTo.equals(type)) continue;
            if (!PassThroughRuleService.matchesSeason(date, rule.getSeasonStartMmdd(), rule.getSeasonEndMmdd())) continue;
            rate = rate.add(rule.getAmountPerNight() == null ? BigDecimal.ZERO : rule.getAmountPerNight());
        }
        return hasClimateRules ? BookingsUtils.normalizeMoney(rate) : null;
    }

    private BigDecimal fallbackNightlyRate(String type, LocalDate date) {
        boolean highSeason = isHighSeason(date.getMonth());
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
