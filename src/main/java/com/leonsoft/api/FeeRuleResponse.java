package com.leonsoft.api;

import com.leonsoft.models.FeeRule;
import java.math.BigDecimal;
import java.time.LocalDate;

public record FeeRuleResponse(String id, String name, String category, boolean active, String appliesToAssetType,
                              String appliesToAssetId,
                              String appliesToAttributeKey, String appliesToAttributeValue,
                              String seasonStartMmdd, String seasonEndMmdd, String unit, String valueType,
                              BigDecimal value, Integer displayOrder, String lineKind,
                              LocalDate validFrom, LocalDate validTo, String exclusiveGroup, Integer priority,
                              String conditionsJson) {
    public static FeeRuleResponse from(FeeRule r) {
        return new FeeRuleResponse(r.getId(), r.getName(), r.getCategory(), r.isActive(), r.getAppliesToAssetType(),
                r.getAppliesToAssetId(),
                r.getAppliesToAttributeKey(), r.getAppliesToAttributeValue(),
                r.getSeasonStartMmdd(), r.getSeasonEndMmdd(), r.getUnit(), r.getValueType(), r.getValue(), r.getDisplayOrder(),
                r.getLineKind(), r.getValidFrom(), r.getValidTo(), r.getExclusiveGroup(), r.getPriority(), r.getConditionsJson());
    }
}
