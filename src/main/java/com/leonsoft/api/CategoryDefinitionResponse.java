package com.leonsoft.api;

import com.leonsoft.models.CategoryDefinition;

public record CategoryDefinitionResponse(String id, String kind, String label, String icon,
                                         String appliesToAssetType, boolean active, Integer displayOrder) {
    public static CategoryDefinitionResponse from(CategoryDefinition c) {
        return new CategoryDefinitionResponse(c.getId(), c.getKind(), c.getLabel(), c.getIcon(),
                c.getAppliesToAssetType(), c.isActive(), c.getDisplayOrder());
    }
}
