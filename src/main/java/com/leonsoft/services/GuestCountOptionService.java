package com.leonsoft.services;

import com.leonsoft.api.GuestCountOptionRequest;
import com.leonsoft.api.GuestCountOptionUpdateRequest;
import com.leonsoft.models.GuestCountOption;
import com.leonsoft.repositories.BookingRepository;
import com.leonsoft.repositories.GuestCountOptionRepository;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class GuestCountOptionService {
    private static final Logger log = LoggerFactory.getLogger(GuestCountOptionService.class);

    private final GuestCountOptionRepository repository;
    private final BookingRepository bookingRepository;

    public GuestCountOptionService(GuestCountOptionRepository repository, BookingRepository bookingRepository) {
        this.repository = repository;
        this.bookingRepository = bookingRepository;
    }

    public List<GuestCountOption> getAll() {
        return repository.findAllOrderedForDisplay();
    }

    public GuestCountOption create(GuestCountOptionRequest request) {
        if (repository.existsByValue(request.value())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A guest count option with this value already exists.");
        }
        GuestCountOption option = request.toEntity(UUID.randomUUID().toString());
        option.setLabel(request.label().trim());
        if (option.getDisplayOrder() == null) {
            option.setDisplayOrder(nextDisplayOrder());
        } else {
            ensureDisplayOrderUnique(option.getDisplayOrder(), null);
        }
        long started = System.nanoTime();
        GuestCountOption saved = repository.save(option);
        log.info("action=guest_count_create status=success user={} id={} value={} durationMs={}",
                BookingsUtils.currentUsername(), saved.getId(), saved.getValue(), (System.nanoTime() - started) / 1_000_000);
        return saved;
    }

    public GuestCountOption update(String id, GuestCountOptionUpdateRequest request) {
        GuestCountOption option = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Guest count option not found."));
        if (repository.existsByValueAndIdNot(request.value(), id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A guest count option with this value already exists.");
        }
        Integer displayOrder = request.displayOrder() != null ? request.displayOrder() : option.getDisplayOrder();
        ensureDisplayOrderUnique(displayOrder, id);
        option.setValue(request.value());
        option.setLabel(request.label().trim());
        option.setActive(Boolean.TRUE.equals(request.active()));
        option.setDisplayOrder(displayOrder);
        long started = System.nanoTime();
        GuestCountOption saved = repository.save(option);
        log.info("action=guest_count_update status=success user={} id={} value={} active={} durationMs={}",
                BookingsUtils.currentUsername(), saved.getId(), saved.getValue(), saved.isActive(), (System.nanoTime() - started) / 1_000_000);
        return saved;
    }

    public void delete(String id) {
        GuestCountOption option = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Guest count option not found."));
        if (bookingRepository.existsByNumOfGuests(option.getValue())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Cannot delete guest count because it is used by bookings. Deactivate it instead.");
        }
        long started = System.nanoTime();
        repository.deleteById(option.getId());
        log.info("action=guest_count_delete status=success user={} id={} value={} durationMs={}",
                BookingsUtils.currentUsername(), option.getId(), option.getValue(), (System.nanoTime() - started) / 1_000_000);
    }

    public GuestCountOption requireExistingByValue(Integer value) {
        return repository.findAllOrderedForDisplay().stream()
                .filter(option -> option.getValue() != null && option.getValue().equals(value))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selected guest count is not available."));
    }

    private int nextDisplayOrder() {
        int max = repository.findAllOrderedForDisplay().stream()
                .map(GuestCountOption::getDisplayOrder)
                .filter(order -> order != null)
                .mapToInt(Integer::intValue)
                .max()
                .orElse(0);
        return max + 1;
    }

    private void ensureDisplayOrderUnique(Integer displayOrder, String excludeId) {
        if (displayOrder == null) return;
        boolean duplicate = repository.findAllOrderedForDisplay().stream()
                .filter(o -> excludeId == null || !excludeId.equals(o.getId()))
                .map(GuestCountOption::getDisplayOrder)
                .anyMatch(displayOrder::equals);
        if (duplicate) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A guest count option with this display order already exists.");
        }
    }
}
