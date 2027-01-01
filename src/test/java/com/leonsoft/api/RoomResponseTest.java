package com.leonsoft.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.leonsoft.models.Asset;
import org.junit.jupiter.api.Test;

class AssetResponseTest {

    @Test
    void fromMapsResourceFields() {
        Asset asset = new Asset("r1", "rooms", "APT 2");
        asset.setNotes("Sea view");
        asset.setDisplayOrder(3);

        AssetResponse response = AssetResponse.from(asset);

        assertEquals("r1", response.id());
        assertEquals("rooms", response.type());
        assertEquals("APT 2", response.name());
        assertTrue(response.active());
        assertEquals("Sea view", response.notes());
        assertEquals(3, response.displayOrder());
    }
}
