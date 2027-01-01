package com.leonsoft.api;

import com.leonsoft.models.Asset;
import java.util.Map;

public record AssetResponse(
        String id,
        String type,
        String name,
        boolean active,
        String notes,
        Integer displayOrder,
        Map<String, String> attributes,
        String housekeepingStatus,
        String amaNumber,
        String taxProfile,
        String climateFeeType,
        boolean vatApplicable,
        boolean stayoverFeeApplicable) {

    public static AssetResponse from(Asset asset) {
        return new AssetResponse(
                asset.getId(),
                asset.getAssetType(),
                asset.getName(),
                asset.isActive(),
                AssetRequest.normalizeNotes(asset.getNotes()),
                asset.getDisplayOrder(),
                Map.copyOf(asset.getAttributes()),
                asset.getHousekeepingStatus(),
                asset.getAmaNumber(),
                asset.getTaxProfile(),
                asset.getClimateFeeType(),
                asset.isVatApplicable(),
                asset.isStayoverFeeApplicable());
    }
}
