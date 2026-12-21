package com.leonsoft.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.leonsoft.api.RoomRequest;
import com.leonsoft.api.RoomUpdateRequest;
import com.leonsoft.models.Room;
import com.leonsoft.repositories.BookingRepository;
import com.leonsoft.repositories.RoomRepository;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@ExtendWith(MockitoExtension.class)
class RoomServiceTest {

    @Mock
    private RoomRepository resourceRepository;

    @Mock
    private BookingRepository bookingRepository;

    @InjectMocks
    private RoomService resourceService;

    @Test
    void createsNamedResourceWithGeneratedId() {
        RoomRequest request = new RoomRequest("rooms", "  Suite 1  ", new java.math.BigDecimal("2.50"), "note", null, "CLEAN", null, "INDIVIDUAL_1_2", "APARTMENT_ROOM", false, false);
        when(resourceRepository.save(any(Room.class)))
              .thenAnswer(invocation -> invocation.getArgument(0));

        Room result = resourceService.create(request);

        assertEquals("rooms", result.getType());
        assertEquals("Suite 1", result.getName());
        assertEquals(new java.math.BigDecimal("2.50"), result.getRentalTaxPerNight());
        assertEquals("note", result.getNotes());
        assertEquals("CLEAN", result.getHousekeepingStatus());
        assertEquals(1, result.getDisplayOrder());
        assertEquals(null, result.getAmaNumber());
        assertEquals("INDIVIDUAL_1_2", result.getTaxProfile());
        assertEquals("APARTMENT_ROOM", result.getClimateFeeType());
        assertEquals(false, result.isVatApplicable());
        assertEquals(false, result.isStayoverFeeApplicable());
        assertNotNull(result.getId());
        verify(resourceRepository).save(any(Room.class));
    }

    @Test
    void rejectsDuplicateNameWithinResourceType() {
        when(resourceRepository.existsByTypeAndNameIgnoreCase("rooms", "Room 1")).thenReturn(true);

        ResponseStatusException exception = assertThrows(
              ResponseStatusException.class,
              () -> resourceService.create(new RoomRequest("rooms", "Room 1", java.math.BigDecimal.ZERO, null, null, null, null, null, null, null, null)));

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
    }

    @Test
    void requireExistingReturnsInactiveResource() {
        Room inactive = new Room("inactive", "rooms", "APT 1");
        inactive.setActive(false);
        when(resourceRepository.findById("inactive")).thenReturn(Optional.of(inactive));

        Room result = resourceService.requireExisting("inactive");

        assertEquals("inactive", result.getId());
        assertEquals(false, result.isActive());
    }

    @Test
    void updatesRoomNameTaxAndActive() {
        Room resource = new Room("r1", "rooms", "APT 1");
        resource.setRentalTaxPerNight(new java.math.BigDecimal("1.00"));
        when(resourceRepository.findById("r1")).thenReturn(Optional.of(resource));
        when(resourceRepository.existsByTypeAndNameIgnoreCaseAndIdNot("rooms", "APT 2", "r1")).thenReturn(false);
        when(resourceRepository.save(any(Room.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Room updated = resourceService.update("r1",
                new RoomUpdateRequest("  APT 2  ", new java.math.BigDecimal("2.50"), false, "note", 3, "DIRTY", "AMA-1", "INDIVIDUAL_1_2", "APARTMENT_ROOM", false, false));

        assertEquals("APT 2", updated.getName());
        assertEquals(new java.math.BigDecimal("2.50"), updated.getRentalTaxPerNight());
        assertEquals(false, updated.isActive());
        assertEquals(3, updated.getDisplayOrder());
        assertEquals("DIRTY", updated.getHousekeepingStatus());
    }

    @Test
    void rejectsDuplicateNameOnUpdate() {
        Room resource = new Room("r1", "rooms", "APT 1");
        when(resourceRepository.findById("r1")).thenReturn(Optional.of(resource));
        when(resourceRepository.existsByTypeAndNameIgnoreCaseAndIdNot("rooms", "APT 2", "r1")).thenReturn(true);

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> resourceService.update("r1", new RoomUpdateRequest("APT 2", java.math.BigDecimal.ZERO, true, null, null, null, null, null, null, null, null)));

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
    }

    @Test
    void updatesHousekeepingStatus() {
        Room resource = new Room("r1", "rooms", "APT 1");
        when(resourceRepository.findById("r1")).thenReturn(Optional.of(resource));
        when(resourceRepository.save(any(Room.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Room updated = resourceService.updateHousekeeping("r1", "DIRTY");

        assertEquals("DIRTY", updated.getHousekeepingStatus());
    }

    @Test
    void normalizesLegacyInspectedStatusToClean() {
        Room resource = new Room("r1", "rooms", "APT 1");
        when(resourceRepository.findById("r1")).thenReturn(Optional.of(resource));
        when(resourceRepository.save(any(Room.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Room updated = resourceService.updateHousekeeping("r1", "INSPECTED");

        assertEquals("CLEAN", updated.getHousekeepingStatus());
    }
}
