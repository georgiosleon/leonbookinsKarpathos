package com.leonsoft.config;

import com.leonsoft.models.Booking;
import com.leonsoft.models.Room;
import com.leonsoft.repositories.BookingRepository;
import com.leonsoft.repositories.RoomRepository;
import com.leonsoft.services.BookingsUtils;
import com.leonsoft.services.ClimateFeeRateService;
import java.math.BigDecimal;
import java.util.HashMap;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

@Component
public class ClimateFeeRecalculator implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(ClimateFeeRecalculator.class);

    private final BookingRepository bookingRepository;
    private final RoomRepository roomRepository;
    private final ClimateFeeRateService climateFeeRateService;

    public ClimateFeeRecalculator(BookingRepository bookingRepository, RoomRepository roomRepository,
                                  ClimateFeeRateService climateFeeRateService) {
        this.bookingRepository = bookingRepository;
        this.roomRepository = roomRepository;
        this.climateFeeRateService = climateFeeRateService;
    }

    @Override
    public void run(ApplicationArguments args) {
        Map<String, Room> rooms = new HashMap<>();
        for (Room r : roomRepository.findAll()) {
            rooms.put(r.getId(), r);
        }
        int updated = 0;
        for (Booking booking : bookingRepository.findAll()) {
            if (booking.getStartDate() == null || booking.getEndDate() == null || booking.getRoomId() == null) {
                continue;
            }
            Room room = rooms.get(booking.getRoomId());
            String climateFeeType = room != null ? room.getClimateFeeType() : "APARTMENT_ROOM";
            BigDecimal computed = climateFeeRateService.totalForStay(climateFeeType, booking.getStartDate(), booking.getEndDate());
            BigDecimal current = BookingsUtils.normalizeMoney(booking.getRentalTax());
            if (current.compareTo(computed) != 0) {
                booking.setRentalTax(computed);
                // Balance excludes climate fee; do not touch balance/charge/received/commission.
                bookingRepository.save(booking);
                updated++;
            }
        }
        if (updated > 0) {
            log.info("Recalculated climate fee for {} booking(s) using type+season rates.", updated);
        }
    }
}
