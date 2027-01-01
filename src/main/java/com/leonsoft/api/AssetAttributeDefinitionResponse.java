package com.leonsoft.api;

import com.leonsoft.models.AssetAttributeDefinition;
import com.leonsoft.models.AssetAttributeOption;
import java.util.List;

public record AssetAttributeDefinitionResponse(
        String id,
        String assetType,
        String label,
        String fieldType,
        boolean required,
        boolean active,
        String defaultValue,
        Integer displayOrder,
        List<OptionItem> options) {
    public record OptionItem(String id, String label, Integer displayOrder) {}

    public static AssetAttributeDefinitionResponse from(AssetAttributeDefinition d) {
        List<OptionItem> opts = d.getOptions() == null ? List.of() : d.getOptions().stream()
                .map(o -> new OptionItem(o.getId(), o.getLabel(), o.getDisplayOrder())).toList();
        return new AssetAttributeDefinitionResponse(d.getId(), d.getAssetType(), d.getLabel(), d.getFieldType(),
                d.isRequired(), d.isActive(), d.getDefaultValue(), d.getDisplayOrder(), opts);
    }
}
