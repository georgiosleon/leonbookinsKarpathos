package com.leonsoft.services;

import com.leonsoft.api.BookingAgencyRequest;
import com.leonsoft.api.BookingAgencyUpdateRequest;
import com.leonsoft.models.BookingAgency;
import com.leonsoft.repositories.BookingAgencyRepository;
import com.leonsoft.repositories.BookingRepository;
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
public class BookingAgencyService {
    private static final Logger log = LoggerFactory.getLogger(BookingAgencyService.class);

    private final BookingAgencyRepository repository;
    private final BookingRepository bookingRepository;

    public BookingAgencyService(BookingAgencyRepository repository, BookingRepository bookingRepository) {
        this.repository = repository;
        this.bookingRepository = bookingRepository;
    }

    public List<BookingAgency> getAll() {
        return repository.findAllOrderedForDisplay();
    }

    public BookingAgency create(BookingAgencyRequest request) {
        String name = request.name().trim();
        if (repository.existsByNameIgnoreCase(name)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An agency with this name already exists.");
        }
        BookingAgency agency = request.toEntity(UUID.randomUUID().toString());
        if (agency.getDisplayOrder() == null) {
            agency.setDisplayOrder(nextDisplayOrder());
        } else {
            ensureDisplayOrderUnique(agency.getDisplayOrder(), null);
        }
        long started = System.nanoTime();
        BookingAgency saved = repository.save(agency);
        log.info("action=booking_agency_create status=success user={} id={} name={} durationMs={}",
                BookingsUtils.currentUsername(), saved.getId(), saved.getName(), (System.nanoTime() - started) / 1_000_000);
        return saved;
    }

    public BookingAgency update(String id, BookingAgencyUpdateRequest request) {
        BookingAgency agency = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Agency not found."));
        String name = request.name().trim();
        if (repository.existsByNameIgnoreCaseAndIdNot(name, id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An agency with this name already exists.");
        }
        Integer displayOrder = request.displayOrder() != null ? request.displayOrder() : agency.getDisplayOrder();
        ensureDisplayOrderUnique(displayOrder, id);
        agency.setName(name);
        agency.setActive(Boolean.TRUE.equals(request.active()));
        agency.setDisplayOrder(displayOrder);
        long started = System.nanoTime();
        BookingAgency saved = repository.save(agency);
        log.info("action=booking_agency_update status=success user={} id={} name={} active={} durationMs={}",
                BookingsUtils.currentUsername(), saved.getId(), saved.getName(), saved.isActive(), (System.nanoTime() - started) / 1_000_000);
        return saved;
    }

    public void delete(String id) {
        BookingAgency agency = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Agency not found."));
        if (bookingRepository.existsByAgency(agency.getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Cannot delete agency because it is used by bookings. Deactivate it instead.");
        }
        long started = System.nanoTime();
        repository.deleteById(agency.getId());
        log.info("action=booking_agency_delete status=success user={} id={} name={} durationMs={}",
                BookingsUtils.currentUsername(), agency.getId(), agency.getName(), (System.nanoTime() - started) / 1_000_000);
    }

    public BookingAgency requireExisting(String id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selected agency does not exist."));
    }

    public Map<String, String> namesById() {
        return repository.findAllOrderedForDisplay().stream()
                .collect(Collectors.toMap(BookingAgency::getId, BookingAgency::getName));
    }

    private int nextDisplayOrder() {
        int max = repository.findAllOrderedForDisplay().stream()
                .map(BookingAgency::getDisplayOrder)
                .filter(order -> order != null)
                .mapToInt(Integer::intValue)
                .max()
                .orElse(0);
        return max + 1;
    }

    private void ensureDisplayOrderUnique(Integer displayOrder, String excludeId) {
        if (displayOrder == null) return;
        boolean duplicate = repository.findAllOrderedForDisplay().stream()
                .filter(a -> excludeId == null || !excludeId.equals(a.getId()))
                .map(BookingAgency::getDisplayOrder)
                .anyMatch(displayOrder::equals);
        if (duplicate) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An agency with this display order already exists.");
        }
    }
}
