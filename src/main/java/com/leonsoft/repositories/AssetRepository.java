package com.leonsoft.repositories;

import com.leonsoft.models.Asset;
import java.util.List;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.CrudRepository;

public interface AssetRepository extends CrudRepository<Asset, String> {
    @Query("select a from Asset a order by a.assetType asc, "
            + "case when a.displayOrder is null then 1 else 0 end asc, "
            + "a.displayOrder asc, lower(a.name) asc")
    List<Asset> findAllOrderedForDisplay();

    List<Asset> findByAssetTypeOrderByDisplayOrderAscNameAsc(String assetType);

    boolean existsByAssetTypeAndNameIgnoreCase(String assetType, String name);

    boolean existsByAssetTypeAndNameIgnoreCaseAndIdNot(String assetType, String name, String id);
}
