package com.leonsoft.services;

import com.leonsoft.models.Booking;
import com.leonsoft.models.Room;
import com.leonsoft.repositories.BookingRepository;
import com.lowagie.text.DocumentException;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.text.Collator;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class BookingReportService {

    private final BookingRepository bookingRepository;
    private final RoomService resourceService;
    private final CurrentUserProvider currentUserProvider;
    private final BookingPdfReportRenderer pdfReportRenderer;

    public BookingReportService(
            BookingRepository bookingRepository,
            RoomService resourceService,
            CurrentUserProvider currentUserProvider,
            BookingPdfReportRenderer pdfReportRenderer) {
        this.bookingRepository = bookingRepository;
        this.resourceService = resourceService;
        this.currentUserProvider = currentUserProvider;
        this.pdfReportRenderer = pdfReportRenderer;
    }

    @Transactional(readOnly = true)
    public void exportReportToPDF(
            HttpServletResponse response,
            String fromDateEuroFmt,
            String toDateEuroFmt,
            String resourceType,
            Locale locale) throws DocumentException, IOException {

        if (!com.leonsoft.models.RoomType.isSupported(resourceType)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid report resource type.");
        }

        LocalDate startDate = LocalDate.parse(fromDateEuroFmt, BookingsUtils.formatterEURO);
        LocalDate endDate = LocalDate.parse(toDateEuroFmt, BookingsUtils.formatterEURO);
        if (endDate.isBefore(startDate)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid report date range.");
        }

        List<Booking> allBookings = getAllBookingsForReport();

        List<Room> resources = resourceService.getAll().stream()
                .filter(resource -> resourceType.equals(resource.getType()))
                .toList();
        Map<String, Room> resourcesById = resources.stream()
                .collect(Collectors.toMap(Room::getId, resource -> resource));

        Map<String, String> namesById = resourceService.namesById();
        List<BookingReportView> bookings = allBookings.stream()
                .filter(booking -> resourcesById.containsKey(booking.getRoomId()))
                .filter(booking -> isArrivalWithinRange(booking, startDate, endDate))
                .sorted(Comparator
                        .comparing(Booking::getStartDate)
                        .thenComparing(
                                booking -> Objects.toString(booking.getName(), ""),
                                Collator.getInstance(locale)))
                .map(booking -> BookingReportView.from(booking, namesById.get(booking.getRoomId())))
                .toList();

        pdfReportRenderer.export(bookings, resources, resourceType, startDate, endDate, locale, response);
    }



    private List<Booking> getAllBookingsForReport() {
        return currentUserProvider.getCurrentUser()
                .map(user -> bookingRepository.findAllByOrderByStartDateAsc())
                .orElse(List.of());
    }

    private static boolean isArrivalWithinRange(Booking booking, LocalDate startDate, LocalDate endDate) {
        LocalDate arrival = booking.getStartDate();
        return arrival != null && !arrival.isBefore(startDate) && !arrival.isAfter(endDate);
    }
}
