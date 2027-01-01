package com.leonsoft.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.leonsoft.api.AssetRequest;
import com.leonsoft.api.AssetUpdateRequest;
import com.leonsoft.models.Asset;
import com.leonsoft.repositories.AssetAttributeDefinitionRepository;
import com.leonsoft.repositories.AssetRepository;
import com.leonsoft.repositories.BookingRepository;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@ExtendWith(MockitoExtension.class)
class AssetServiceTest {

    @Mock
    private AssetRepository assetRepository;

    @Mock
    private BookingRepository bookingRepository;

    @Mock
    private AssetAttributeDefinitionRepository attributeDefinitionRepository;

    @Mock
    private AuditService auditService;

    @Test
    void createsResource() {
        when(assetRepository.existsByAssetTypeAndNameIgnoreCase("rooms", "APT 1")).thenReturn(false);
        when(assetRepository.save(any(Asset.class))).thenAnswer(invocation -> invocation.getArgument(0));

        AssetService assetService = new AssetService(assetRepository, bookingRepository, attributeDefinitionRepository, auditService);

        Asset saved = assetService.create(new AssetRequest("rooms", "APT 1", "  sea view  ", 2));

        ArgumentCaptor<Asset> captor = ArgumentCaptor.forClass(Asset.class);
        verify(assetRepository).save(captor.capture());
        assertEquals("rooms", captor.getValue().getAssetType());
        assertEquals("APT 1", captor.getValue().getName());
        assertEquals("sea view", captor.getValue().getNotes());
        assertEquals(2, captor.getValue().getDisplayOrder());
        assertEquals(true, captor.getValue().isActive());
        assertEquals("APT 1", saved.getName());
    }

    @Test
    void rejectsDuplicateNames() {
        when(assetRepository.existsByAssetTypeAndNameIgnoreCase("rooms", "APT 1")).thenReturn(true);
        AssetService assetService = new AssetService(assetRepository, bookingRepository, attributeDefinitionRepository, auditService);

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> assetService.create(new AssetRequest("rooms", "APT 1", null, 1)));

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
    }

    @Test
    void rejectsUnsupportedType() {
        AssetService assetService = new AssetService(assetRepository, bookingRepository, attributeDefinitionRepository, auditService);

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> assetService.create(new AssetRequest("cars", "Car 1", null, 1)));

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
    }

    @Test
    void updatesResource() {
        Asset resource = new Asset("r1", "rooms", "APT 1");
        resource.setDisplayOrder(1);
        when(assetRepository.findById("r1")).thenReturn(Optional.of(resource));
        when(assetRepository.existsByAssetTypeAndNameIgnoreCaseAndIdNot("rooms", "APT 2", "r1")).thenReturn(false);
        when(assetRepository.save(any(Asset.class))).thenAnswer(invocation -> invocation.getArgument(0));

        AssetService assetService = new AssetService(assetRepository, bookingRepository, attributeDefinitionRepository, auditService);

        Asset updated = assetService.update("r1", new AssetUpdateRequest("APT 2", false, "note", 3));

        assertEquals("APT 2", updated.getName());
        assertEquals(false, updated.isActive());
        assertEquals(3, updated.getDisplayOrder());
        assertEquals("note", updated.getNotes());
    }

    @Test
    void rejectsDuplicateNameOnUpdate() {
        Asset resource = new Asset("r1", "rooms", "APT 1");
        when(assetRepository.findById("r1")).thenReturn(Optional.of(resource));
        when(assetRepository.existsByAssetTypeAndNameIgnoreCaseAndIdNot("rooms", "APT 2", "r1")).thenReturn(true);

        AssetService assetService = new AssetService(assetRepository, bookingRepository, attributeDefinitionRepository, auditService);
        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> assetService.update("r1", new AssetUpdateRequest("APT 2", true, null, null)));

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
    }

    @Test
    void deleteRejectsWhenBookingsExist() {
        Asset resource = new Asset("r1", "rooms", "APT 1");
        when(assetRepository.findById("r1")).thenReturn(Optional.of(resource));
        when(bookingRepository.existsByAssetId("r1")).thenReturn(true);

        AssetService assetService = new AssetService(assetRepository, bookingRepository, attributeDefinitionRepository, auditService);
        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> assetService.delete("r1"));

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
    }
}
