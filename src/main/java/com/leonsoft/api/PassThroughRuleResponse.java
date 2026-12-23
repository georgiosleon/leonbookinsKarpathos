package com.leonsoft.api;
import com.leonsoft.models.PassThroughRule;
import java.math.BigDecimal;
public record PassThroughRuleResponse(String id, String name, boolean active, String appliesToRoomType, String seasonStartMmdd, String seasonEndMmdd, String unit, BigDecimal amountPerNight, Integer displayOrder) {
    public static PassThroughRuleResponse from(PassThroughRule r) {
        return new PassThroughRuleResponse(r.getId(), r.getName(), r.isActive(), r.getAppliesToRoomType(), r.getSeasonStartMmdd(), r.getSeasonEndMmdd(), r.getUnit(), r.getAmountPerNight(), r.getDisplayOrder());
    }
}
