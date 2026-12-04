package com.leonsoft.services;

import com.leonsoft.api.RoomRequest;
import com.leonsoft.api.RoomUpdateRequest;
import com.leonsoft.models.Room;
import com.leonsoft.repositories.RoomRepository;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class RoomService {

    private final RoomRepository resourceRepository;
    public RoomService(RoomRepository resourceRepository) {
        this.resourceRepository = resourceRepository;
    }

    public List<Room> getAll() {
        return resourceRepository.findAllByOrderByTypeAscNameAsc();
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
        Room saved = resourceRepository.save(request.toResource(UUID.randomUUID().toString()));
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
        resource.setName(name);
        resource.setRentalTaxPerNight(request.rentalTaxPerNight() == null ? BigDecimal.ZERO : request.rentalTaxPerNight());
        resource.setActive(Boolean.TRUE.equals(request.active()));
        resource.setNotes(RoomRequest.normalizeNotes(request.notes()));
        Room saved = resourceRepository.save(resource);
        return saved;
    }

    public Room requireExisting(String id) {
        return resourceRepository.findById(id)
              .orElseThrow(() -> new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "The selected resource is not available."));
    }

    public Map<String, String> namesById() {
        return resourceRepository.findAllByOrderByTypeAscNameAsc().stream()
              .collect(Collectors.toMap(Room::getId, Room::getName));
    }
}
