package com.leonsoft.services;

import com.leonsoft.api.BookingRequest;
import com.leonsoft.models.Booking;
import com.leonsoft.models.Asset;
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
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

@Service
public class BookingsService {

    private static final Logger log = LoggerFactory.getLogger(BookingsService.class);
    private static final java.util.concurrent.ConcurrentHashMap<String, Object> ROOM_LOCKS = new java.util.concurrent.ConcurrentHashMap<>();

    private final BookingRepository bookingRepository;
    private final AssetService assetService;
    private final CustomerTypeService customerTypeService;
    private final BookingAgencyService bookingAgencyService;
    private final GuestCountOptionService guestCountOptionService;
    private final BookingAvailabilityPolicy availabilityPolicy;
    private final BookingOverlapChecker overlapChecker;
    private final CurrentUserProvider currentUserProvider;
    private final FinancialLedgerService financialsService;
    private final TransactionTemplate transactionTemplate;
    private final AuditService auditService;

    public BookingsService(
            BookingRepository bookingRepository,
            AssetService assetService,
            CustomerTypeService customerTypeService,
            BookingAgencyService bookingAgencyService,
            GuestCountOptionService guestCountOptionService,
            BookingAvailabilityPolicy availabilityPolicy,
            BookingOverlapChecker overlapChecker,
            CurrentUserProvider currentUserProvider,
            FinancialLedgerService financialsService,
            TransactionTemplate transactionTemplate,
            AuditService auditService) {
        this.bookingRepository = bookingRepository;
        this.assetService = assetService;
        this.customerTypeService = customerTypeService;
        this.bookingAgencyService = bookingAgencyService;
        this.guestCountOptionService = guestCountOptionService;
        this.availabilityPolicy = availabilityPolicy;
        this.overlapChecker = overlapChecker;
        this.currentUserProvider = currentUserProvider;
        this.financialsService = financialsService;
        this.transactionTemplate = transactionTemplate;
        this.auditService = auditService;
    }

    private boolean canModifyBooking() {
        User currentUser = currentUserProvider.getCurrentUser().orElse(null);
        return currentUser != null && (currentUser.isAdmin() || currentUser.isOperator());
    }

    public Booking create(Booking booking, BookingRequest request) {
        User currentUser = currentUserProvider.getCurrentUser().orElse(null);
        String username = currentUser != null ? currentUser.getUsername() : "unknown";
        long started = System.nanoTime();
        log.info("action=booking_create status=start user={} assetId={} start={} end={}", username, booking.getAssetId(), booking.getStartDate(), booking.getEndDate());
        booking.setId(UUID.randomUUID().toString());
        if (currentUser != null) booking.setUser(currentUser);
        Booking saved = saveWithNormalizedValues(booking, null, request);
        log.info("action=booking_create status=success user={} bookingId={} assetId={} bookingStatus={} nights={} grossTotal={} durationMs={}",
                username, saved.getId(), saved.getAssetId(), saved.getStatus(), saved.getNumOfNights(), saved.getGrossTotal(), (System.nanoTime() - started) / 1_000_000);
        auditService.record("CREATE", "Booking", saved.getId(), "asset=" + saved.getAssetId() + " name=" + saved.getName() + " " + saved.getStartDate() + ".." + saved.getEndDate());
        return saved;
    }

    public Booking update(Booking booking, BookingRequest request) {
        long started = System.nanoTime();
        User currentUser = currentUserProvider.getCurrentUser().orElse(null);
        String username = currentUser != null ? currentUser.getUsername() : "unknown";
        Booking existing = booking.getId() == null ? null : bookingRepository.findById(booking.getId()).orElse(null);
        if (existing == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking not found.");
        }
        if (!canModifyBooking()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not have permission to update this booking.");
        }
        log.info("action=booking_update status=start user={} bookingId={} assetId={} start={} end={}", username, booking.getId(), booking.getAssetId(), booking.getStartDate(), booking.getEndDate());
        booking.setRequestDateTime(existing.getRequestDateTime());
        booking.setUser(existing.getUser());
        Booking saved = saveWithNormalizedValues(booking, existing, request);
        log.info("action=booking_update status=success user={} bookingId={} assetId={} bookingStatus={} nights={} grossTotal={} durationMs={}",
                username, saved.getId(), saved.getAssetId(), saved.getStatus(), saved.getNumOfNights(), saved.getGrossTotal(), (System.nanoTime() - started) / 1_000_000);
        auditService.record("UPDATE", "Booking", saved.getId(), "asset=" + saved.getAssetId() + " name=" + saved.getName() + " " + saved.getStartDate() + ".." + saved.getEndDate() + " status=" + saved.getStatus());
        return saved;
    }

    private Booking saveWithNormalizedValues(Booking booking, Booking existing, BookingRequest request) {
        Asset resource = assetService.requireExisting(booking.getAssetId());
        if (!resource.isActive()) {
            boolean sameExistingResource = existing != null && booking.getAssetId().equals(existing.getAssetId());
            if (!sameExistingResource) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The selected room is not available.");
        }
        if (booking.getAgency() != null && !booking.getAgency().isBlank()) {
            var agency = bookingAgencyService.requireExisting(booking.getAgency());
            booking.setAgency(agency.id());
        }
        if (booking.getNumOfGuests() != null) {
            var guestCount = guestCountOptionService.requireExistingByValue(booking.getNumOfGuests());
            booking.setNumOfGuests(guestCount.value());
        }
        com.leonsoft.models.CustomerTypeOption customerType = null;
        if (booking.getCustomerTypeId() != null && !booking.getCustomerTypeId().isBlank()) {
            customerType = customerTypeService.requireExisting(booking.getCustomerTypeId());
            booking.setCustomerTypeId(customerType.id());
        } else {
            booking.setCustomerTypeId(null);
        }

        LocalDate stDate = booking.getStartDate();
        LocalDate edDate = booking.getEndDate();
        if (stDate == null || edDate == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid request.");
        }

        com.leonsoft.models.CustomerTypeOption resolvedCustomerType = customerType;
        Object roomLock = ROOM_LOCKS.computeIfAbsent(resource.getId(), key -> new Object());
        synchronized (roomLock) {
            return transactionTemplate.execute(status -> {
                if (edDate.isAfter(stDate)
                        && overlapChecker.blocksAvailability(booking.getStatus())
                        && availabilityPolicy.preventsOverlap(resource.getAssetType())
                        && overlapChecker.hasOverlap(booking, stDate, edDate)) {
                    log.warn("action=booking_save status=conflict assetId={} bookingId={} start={} end={} bookingStatus={}", resource.getId(), booking.getId(), stDate, edDate, booking.getStatus());
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Resource is not available for those dates.");
                }

                booking.setStartDate(stDate);
                booking.setEndDate(edDate);
                booking.setNumOfNights(Math.toIntExact(ChronoUnit.DAYS.between(stDate, edDate)));
                booking.setGrossTotal(BookingsUtils.normalizeMoney(booking.getGrossTotal()));

                Booking saved = bookingRepository.save(booking);
                financialsService.replaceLines(saved.getId(), saved.getAssetId(), saved.getAssetType(), request);
                financialsService.loadTotals(saved);
                saved.setAssetName(resource.getName());
                saved.setAssetType(resource.getAssetType());
                saved.setCustomerTypeName(resolvedCustomerType != null ? resolvedCustomerType.label() : null);
                return saved;
            });
        }
    }

    @Transactional
    public Boolean deleteObject(String bookingId) {
        long started = System.nanoTime();
        User currentUser = currentUserProvider.getCurrentUser().orElse(null);
        String username = currentUser != null ? currentUser.getUsername() : "unknown";
        log.info("action=booking_delete status=start user={} bookingId={}", username, bookingId);
        bookingRepository.findById(bookingId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking not found."));
        if (!canModifyBooking()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not have permission to delete this booking.");
        }
        financialsService.deleteBookingLines(bookingId);
        bookingRepository.deleteById(bookingId);
        log.info("action=booking_delete status=success user={} bookingId={} durationMs={}", username, bookingId, (System.nanoTime() - started) / 1_000_000);
        auditService.record("DELETE", "Booking", bookingId, "deleted");
        return true;
    }

    @Transactional(readOnly = true)
    public List<Booking> getAll() {
        User currentUser = currentUserProvider.getCurrentUser().orElse(null);
        if (currentUser == null) return List.of();
        List<Booking> bookings = bookingRepository.findAllByOrderByStartDateAsc();
        Map<String, String> assetNames = assetService.namesById();
        Map<String, String> customerTypeNames = customerTypeService.namesById();
        for (Booking booking : bookings) {
            String name = assetNames.get(booking.getAssetId());
            if (name != null && !name.isBlank()) booking.setAssetName(name);
            if (booking.getCustomerTypeId() != null) booking.setCustomerTypeName(customerTypeNames.get(booking.getCustomerTypeId()));
        }
        financialsService.loadTotals(bookings);
        return bookings;
    }

    public FinancialLedgerService financials() { return financialsService; }
}
