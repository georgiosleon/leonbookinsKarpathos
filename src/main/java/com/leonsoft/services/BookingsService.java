package com.leonsoft.services;

import com.leonsoft.models.Booking;
import com.leonsoft.models.BookingResource;
import com.leonsoft.models.BookingStatus;
import com.leonsoft.models.User;
import com.leonsoft.repositories.BookingRepository;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Service class for booking business logic with role-based access control */
@Service
public class BookingsService {

    private static final Logger log = LoggerFactory.getLogger(BookingsService.class);

    private final BookingRepository bookingRepository;
    private final BookingResourceService resourceService;
    private final BookingAvailabilityPolicy availabilityPolicy;
    private final BookingOverlapChecker overlapChecker;
    private final CurrentUserProvider currentUserProvider;
    private final AuditService auditService;

    public BookingsService(
            BookingRepository bookingRepository,
            BookingResourceService resourceService,
            BookingAvailabilityPolicy availabilityPolicy,
            BookingOverlapChecker overlapChecker,
            CurrentUserProvider currentUserProvider,
            AuditService auditService) {
        this.bookingRepository = bookingRepository;
        this.resourceService = resourceService;
        this.availabilityPolicy = availabilityPolicy;
        this.overlapChecker = overlapChecker;
        this.currentUserProvider = currentUserProvider;
        this.auditService = auditService;
    }

    /** Admins and operators can create/update/delete any booking; guests cannot. */
    private boolean canModifyBooking() {
        User currentUser = currentUserProvider.getCurrentUser().orElse(null);
        return currentUser != null && (currentUser.isAdmin() || currentUser.isOperator());
    }

    @Transactional
    public Booking create(Booking booking) {

        User currentUser = currentUserProvider.getCurrentUser().orElse(null);
        String generatedId = UUID.randomUUID().toString();

        if (log.isDebugEnabled()) {
            log.debug("Creating booking by user: {}", currentUser != null ? currentUser.getUsername() : "unknown");
        }
        booking.setId(generatedId);

        // Assign current user as the booking owner if authenticated.
        if (currentUser != null) {
            booking.setUser(currentUser);
        }

        Booking saved = saveWithNormalizedValues(booking);

        if (log.isDebugEnabled()) {
            log.debug("Booking created with ID: {}", saved.getId());
        }
        auditService.record("CREATE", "Booking", saved.getId(), "resource=" + saved.getResourceId() + ",status=" + saved.getStatus());
        return saved;
    }

    @Transactional
    public Booking update(Booking booking) {
        Booking existing = booking.getId() == null
                ? null
                : bookingRepository.findById(booking.getId()).orElse(null);
        if (existing == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking not found.");
        }

        if (!canModifyBooking()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not have permission to update this booking.");
        }

        if (log.isDebugEnabled()) {
            log.debug("Updating booking");
        }
        booking.setRequestDateTime(existing.getRequestDateTime());
        return saveWithNormalizedValues(booking);
    }

    @Transactional
    private Booking saveWithNormalizedValues(Booking booking) {
        BookingResource resource = resourceService.requireExisting(booking.getResourceId());
        if (!resource.isActive()) {
            boolean sameExistingResource = booking.getId() != null
                    && bookingRepository.findById(booking.getId())
                        .map(Booking::getResourceId)
                        .filter(booking.getResourceId()::equals)
                        .isPresent();
            if (!sameExistingResource) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The selected room or vehicle is not available.");
            }
        }
        LocalDate stDate = booking.getStartDate();
        LocalDate edDate = booking.getEndDate();
        if (stDate == null || edDate == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid request.");
        }

        if (edDate.isAfter(stDate)
                && overlapChecker.isBookable(booking.getStatus())
                && availabilityPolicy.preventsOverlap(resource.getType())
                && overlapChecker.hasOverlap(booking, stDate, edDate)) {
            String unavailableMessage = "Resource is not available for those dates.";
            throw new ResponseStatusException(HttpStatus.CONFLICT, unavailableMessage);
        }

        booking.setStartDate(stDate);
        booking.setEndDate(edDate);

        booking.setNumOfNights(Math.toIntExact(ChronoUnit.DAYS.between(stDate, edDate)));
        booking.setCharge(BookingsUtils.normalizeMoney(booking.getCharge()));
        booking.setCommission(BookingsUtils.normalizeMoney(booking.getCommission()));
        booking.setReceived(BookingsUtils.normalizeMoney(booking.getReceived()));
        java.math.BigDecimal rentalTax = BookingsUtils.normalizeMoney(resource.getRentalTaxPerNight())
                .multiply(java.math.BigDecimal.valueOf(booking.getNumOfNights()));
        booking.setRentalTax(BookingsUtils.normalizeMoney(rentalTax));
        booking.setBalance(BookingsUtils.calculateBalance(
                booking.getCharge(), booking.getReceived(), booking.getCommission(), booking.getRentalTax()));

        Booking saved = bookingRepository.save(booking);
        saved.setResourceName(resource.getName());
        return saved;
    }

    public Boolean deleteObject(String bookingId) {
        log.debug("Delete booking {}", bookingId);
        bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking not found."));

        if (!canModifyBooking()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not have permission to delete this booking.");
        }

        bookingRepository.deleteById(bookingId);
        auditService.record("DELETE", "Booking", bookingId, "hard-delete");
        return true;
    }

    public void delCancelledBooking(String bookingId) {
        log.debug("Delete cancelled booking {}", bookingId);
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking not found."));
        if (!BookingStatus.isCancelled(booking.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only cancelled bookings can be deleted.");
        }

        if (!canModifyBooking()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not have permission to delete this booking.");
        }

        bookingRepository.deleteById(bookingId);
        auditService.record("DELETE_CANCELLED", "Booking", bookingId, "cancelled-only");
    }

    @Transactional(readOnly = true)
    public List<Booking> getAll() {
        User currentUser = currentUserProvider.getCurrentUser().orElse(null);
        if (currentUser == null) {
            return List.of();
        }
        // All authenticated roles can view all bookings; mutation permissions differ.
        List<Booking> bookings = bookingRepository.findAllByOrderByStartDateAsc();
        Map<String, String> resourceNames = resourceService.namesById();
        for (Booking booking : bookings) {
            String name = resourceNames.get(booking.getResourceId());
            if (name != null && !name.isBlank()) {
                booking.setResourceName(name);
            }
        }
        return bookings;
    }
}
