package com.leonsoft.repositories;

import com.leonsoft.models.AssetAttributeDefinition;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AssetAttributeDefinitionRepository extends JpaRepository<AssetAttributeDefinition, String> {
    List<AssetAttributeDefinition> findByAssetTypeOrderByDisplayOrderAscLabelAsc(String assetType);
    List<AssetAttributeDefinition> findByAssetTypeIsNullOrderByDisplayOrderAscLabelAsc();
    List<AssetAttributeDefinition> findAllByOrderByAssetTypeAscDisplayOrderAscLabelAsc();
}
