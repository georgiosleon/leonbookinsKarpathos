package com.leonsoft.services;

import com.leonsoft.api.RoomRequest;
import com.leonsoft.api.RoomUpdateRequest;
import com.leonsoft.models.Room;
import com.leonsoft.repositories.BookingRepository;
import com.leonsoft.repositories.RoomRepository;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class RoomService {
    private static final Logger log = LoggerFactory.getLogger(RoomService.class);

    private final RoomRepository resourceRepository;
    private final BookingRepository bookingRepository;

    public RoomService(RoomRepository resourceRepository, BookingRepository bookingRepository) {
        this.resourceRepository = resourceRepository;
        this.bookingRepository = bookingRepository;
    }

    public List<Room> getAll() {
        return resourceRepository.findAllOrderedForDisplay();
    }

    public Room create(RoomRequest request) {
        String resolvedType = (request.type() == null || request.type().isBlank())
                ? com.leonsoft.models.RoomType.ROOMS : request.type().trim();
        if (!com.leonsoft.models.RoomType.isSupported(resolvedType)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported resource type.");
        }
        String name = request.name().trim();
        if (resourceRepository.existsByTypeAndNameIgnoreCase(resolvedType, name)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A resource with this name already exists.");
        }
        Room room = request.toResource(UUID.randomUUID().toString());
        if (room.getDisplayOrder() == null) {
            room.setDisplayOrder(nextDisplayOrder(resolvedType));
        } else {
            ensureDisplayOrderUnique(resolvedType, room.getDisplayOrder(), null);
        }
        long started = System.nanoTime();
        Room saved = resourceRepository.save(room);
        log.info("action=room_create status=success user={} roomId={} name={} type={} durationMs={}",
                BookingsUtils.currentUsername(), saved.getId(), saved.getName(), saved.getType(),
                (System.nanoTime() - started) / 1_000_000);
        return saved;
    }

    public Room update(String id, RoomUpdateRequest request) {
        Room resource = resourceRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resource not found."));
        String name = request.name().trim();
        if (name.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Resource name is required.");
        }
        if (resourceRepository.existsByTypeAndNameIgnoreCaseAndIdNot(resource.getType(), name, id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A resource with this name already exists.");
        }
        Integer displayOrder = request.displayOrder() != null ? request.displayOrder() : resource.getDisplayOrder();
        ensureDisplayOrderUnique(resource.getType(), displayOrder, id);
        resource.setName(name);
        resource.setRentalTaxPerNight(request.rentalTaxPerNight() == null ? BigDecimal.ZERO : request.rentalTaxPerNight());
        resource.setActive(Boolean.TRUE.equals(request.active()));
        resource.setNotes(RoomRequest.normalizeNotes(request.notes()));
        resource.setDisplayOrder(displayOrder);
        if (request.housekeepingStatus() != null && !request.housekeepingStatus().isBlank()) {
            resource.setHousekeepingStatus(RoomRequest.normalizeHousekeepingStatus(request.housekeepingStatus()));
        }
        resource.setAmaNumber(RoomRequest.normalizeNotes(request.amaNumber()));
        resource.setTaxProfile(RoomRequest.normalizeTaxProfile(request.taxProfile()));
        resource.setClimateFeeType(RoomRequest.normalizeClimateFeeType(request.climateFeeType()));
        resource.setVatApplicable(Boolean.TRUE.equals(request.vatApplicable()));
        resource.setStayoverFeeApplicable(Boolean.TRUE.equals(request.stayoverFeeApplicable()));
        long started = System.nanoTime();
        Room saved = resourceRepository.save(resource);
        log.info("action=room_update status=success user={} roomId={} name={} active={} durationMs={}",
                BookingsUtils.currentUsername(), saved.getId(), saved.getName(), saved.isActive(),
                (System.nanoTime() - started) / 1_000_000);
        return saved;
    }

    public Room updateHousekeeping(String id, String housekeepingStatus) {
        Room resource = resourceRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resource not found."));
        long started = System.nanoTime();
        resource.setHousekeepingStatus(RoomRequest.normalizeHousekeepingStatus(housekeepingStatus));
        Room saved = resourceRepository.save(resource);
        log.info("action=room_housekeeping_update status=success user={} roomId={} housekeepingStatus={} durationMs={}",
                BookingsUtils.currentUsername(), saved.getId(), saved.getHousekeepingStatus(),
                (System.nanoTime() - started) / 1_000_000);
        return saved;
    }

    public void delete(String id) {
        Room resource = resourceRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resource not found."));
        if (bookingRepository.existsByRoomId(resource.getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Cannot delete room because it is used by bookings. Deactivate it instead.");
        }
        long started = System.nanoTime();
        resourceRepository.deleteById(resource.getId());
        log.info("action=room_delete status=success user={} roomId={} name={} durationMs={}",
                BookingsUtils.currentUsername(), resource.getId(), resource.getName(),
                (System.nanoTime() - started) / 1_000_000);
    }

    public Room requireExisting(String id) {
        return resourceRepository.findById(id)
              .orElseThrow(() -> new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "The selected resource is not available."));
    }

    public Map<String, String> namesById() {
        return resourceRepository.findAllOrderedForDisplay().stream()
              .collect(Collectors.toMap(Room::getId, Room::getName));
    }

    private int nextDisplayOrder(String type) {
        int max = resourceRepository.findAllOrderedForDisplay().stream()
                .filter(room -> type.equals(room.getType()))
                .map(Room::getDisplayOrder)
                .filter(order -> order != null)
                .mapToInt(Integer::intValue)
                .max()
                .orElse(0);
        return max + 1;
    }

    private void ensureDisplayOrderUnique(String type, Integer displayOrder, String excludeId) {
        if (displayOrder == null) {
            return;
        }
        boolean duplicate = resourceRepository.findAllOrderedForDisplay().stream()
                .filter(room -> type.equals(room.getType()))
                .filter(room -> excludeId == null || !excludeId.equals(room.getId()))
                .map(Room::getDisplayOrder)
                .anyMatch(displayOrder::equals);
        if (duplicate) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A resource with this display order already exists.");
        }
    }
}
