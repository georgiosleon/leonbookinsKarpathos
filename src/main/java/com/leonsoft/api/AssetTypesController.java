package com.leonsoft.api;

import com.leonsoft.models.AssetType;
import java.util.List;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/asset-types")
public class AssetTypesController {

    public record AssetTypeResponse(String id, String label, String emoji, boolean preventOverlap,
                                    boolean housekeeping, boolean statutoryReports) {}

    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public List<AssetTypeResponse> getAll() {
        return AssetType.all().stream()
                .map(d -> new AssetTypeResponse(d.id(), d.label(), d.emoji(), d.preventOverlap(), d.housekeeping(), d.statutoryReports()))
                .toList();
    }
}
