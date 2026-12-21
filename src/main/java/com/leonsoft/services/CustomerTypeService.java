package com.leonsoft.services;

import com.leonsoft.api.CustomerTypeRequest;
import com.leonsoft.api.CustomerTypeUpdateRequest;
import com.leonsoft.models.CustomerType;
import com.leonsoft.repositories.BookingRepository;
import com.leonsoft.repositories.CustomerTypeRepository;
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
public class CustomerTypeService {
    private static final Logger log = LoggerFactory.getLogger(CustomerTypeService.class);

    private final CustomerTypeRepository repository;
    private final BookingRepository bookingRepository;

    public CustomerTypeService(CustomerTypeRepository repository, BookingRepository bookingRepository) {
        this.repository = repository;
        this.bookingRepository = bookingRepository;
    }

    public List<CustomerType> getAll() {
        return repository.findAllOrderedForDisplay();
    }

    public CustomerType create(CustomerTypeRequest request) {
        String name = request.name().trim();
        if (repository.existsByNameIgnoreCase(name)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A customer type with this name already exists.");
        }
        CustomerType ct = request.toEntity(UUID.randomUUID().toString());
        if (ct.getDisplayOrder() == null) {
            ct.setDisplayOrder(nextDisplayOrder());
        } else {
            ensureDisplayOrderUnique(ct.getDisplayOrder(), null);
        }
        long started = System.nanoTime();
        CustomerType saved = repository.save(ct);
        log.info("action=customer_type_create status=success user={} id={} name={} durationMs={}",
                BookingsUtils.currentUsername(), saved.getId(), saved.getName(), (System.nanoTime() - started) / 1_000_000);
        return saved;
    }

    public CustomerType update(String id, CustomerTypeUpdateRequest request) {
        CustomerType ct = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer type not found."));
        String name = request.name().trim();
        if (repository.existsByNameIgnoreCaseAndIdNot(name, id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A customer type with this name already exists.");
        }
        Integer displayOrder = request.displayOrder() != null ? request.displayOrder() : ct.getDisplayOrder();
        ensureDisplayOrderUnique(displayOrder, id);
        ct.setName(name);
        ct.setActive(Boolean.TRUE.equals(request.active()));
        ct.setDisplayOrder(displayOrder);
        long started = System.nanoTime();
        CustomerType saved = repository.save(ct);
        log.info("action=customer_type_update status=success user={} id={} name={} active={} durationMs={}",
                BookingsUtils.currentUsername(), saved.getId(), saved.getName(), saved.isActive(), (System.nanoTime() - started) / 1_000_000);
        return saved;
    }

    public Map<String, String> namesById() {
        return repository.findAllOrderedForDisplay().stream()
                .collect(Collectors.toMap(CustomerType::getId, CustomerType::getName));
    }

    public void delete(String id) {
        CustomerType ct = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer type not found."));
        if (bookingRepository.existsByCustomerTypeId(ct.getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Cannot delete customer type because it is used by bookings. Deactivate it instead.");
        }
        long started = System.nanoTime();
        repository.deleteById(ct.getId());
        log.info("action=customer_type_delete status=success user={} id={} name={} durationMs={}",
                BookingsUtils.currentUsername(), ct.getId(), ct.getName(), (System.nanoTime() - started) / 1_000_000);
    }

    public CustomerType requireExisting(String id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "The selected customer type is not available."));
    }

    private int nextDisplayOrder() {
        int max = repository.findAllOrderedForDisplay().stream()
                .map(CustomerType::getDisplayOrder)
                .filter(order -> order != null)
                .mapToInt(Integer::intValue)
                .max()
                .orElse(0);
        return max + 1;
    }

    private void ensureDisplayOrderUnique(Integer displayOrder, String excludeId) {
        if (displayOrder == null) {
            return;
        }
        boolean duplicate = repository.findAllOrderedForDisplay().stream()
                .filter(ct -> excludeId == null || !excludeId.equals(ct.getId()))
                .map(CustomerType::getDisplayOrder)
                .anyMatch(displayOrder::equals);
        if (duplicate) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A customer type with this display order already exists.");
        }
    }
}
