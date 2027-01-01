package com.leonsoft.plugins.rooms;

import com.leonsoft.models.FeeRule;
import com.leonsoft.repositories.FeeRuleRepository;
import com.leonsoft.services.BookingsUtils;
import com.leonsoft.services.FeeRuleService;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

@Service
public class RoomClimateFeePolicy {
    public static final String CLIMATE_FEE_CATEGORY = "CLIMATE_FEE";
    private final FeeRuleRepository ruleRepository;

    public RoomClimateFeePolicy() { this(null); }

    @Autowired
    public RoomClimateFeePolicy(FeeRuleRepository ruleRepository) {
        this.ruleRepository = ruleRepository;
    }

    /**
     * Expected climate-fee nightly amount from configured fee rules (single source of truth).
     * Rules are matched by category CLIMATE_FEE (or legacy name "Climate fee"), PER_NIGHT, attribute climate_fee_type and season.
     */
    public BigDecimal nightlyRate(String climateFeeType, LocalDate date) {
        if (date == null) return BigDecimal.ZERO;
        String type = climateFeeType == null || climateFeeType.isBlank() ? "APARTMENT_ROOM" : climateFeeType;
        BigDecimal fromRules = nightlyRateFromRules(type, date);
        return fromRules == null ? BigDecimal.ZERO.setScale(2) : fromRules;
    }

    private BigDecimal nightlyRateFromRules(String type, LocalDate date) {
        if (ruleRepository == null) return null;
        List<FeeRule> rules = ruleRepository.findByActiveTrueOrderByDisplayOrderAsc();
        boolean hasClimateRules = false;
        BigDecimal rate = BigDecimal.ZERO;
        for (FeeRule rule : rules) {
            if (!isClimateRule(rule) || !"PER_NIGHT".equalsIgnoreCase(rule.getUnit())) continue;
            hasClimateRules = true;
            String attrKey = rule.getAppliesToAttributeKey();
            String appliesTo = rule.getAppliesToAttributeValue();
            // Match when rule targets climate_fee_type (or legacy no-key + value) for this type.
            if (attrKey != null && !attrKey.isBlank() && !"climate_fee_type".equals(attrKey)) continue;
            if (appliesTo != null && !appliesTo.isBlank() && !appliesTo.equals(type)) continue;
            if (!FeeRuleService.matchesSeason(date, rule.getSeasonStartMmdd(), rule.getSeasonEndMmdd())) continue;
            rate = rate.add(rule.getValue() == null ? BigDecimal.ZERO : rule.getValue());
        }
        return hasClimateRules ? BookingsUtils.normalizeMoney(rate) : null;
    }

    private boolean isClimateRule(FeeRule rule) {
        if (CLIMATE_FEE_CATEGORY.equalsIgnoreCase(rule.getCategory())) return true;
        // Legacy fallback: name-based climate rules.
        return "Climate fee".equalsIgnoreCase(rule.getName());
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

}
