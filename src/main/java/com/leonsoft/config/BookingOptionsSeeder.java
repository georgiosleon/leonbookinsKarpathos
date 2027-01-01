package com.leonsoft.config;

import com.leonsoft.models.BookingAgencyOption;
import com.leonsoft.models.CountryOption;
import com.leonsoft.models.CustomerTypeOption;
import com.leonsoft.models.GuestCountOptionValue;
import com.leonsoft.repositories.BookingAgencyRepository;
import com.leonsoft.repositories.CountryOptionRepository;
import com.leonsoft.repositories.CustomerTypeRepository;
import com.leonsoft.repositories.GuestCountOptionRepository;
import jakarta.annotation.PostConstruct;
import java.util.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class BookingOptionsSeeder {
    private static final Logger log = LoggerFactory.getLogger(BookingOptionsSeeder.class);
    private final BookingAgencyRepository agencyRepo;
    private final CustomerTypeRepository customerTypeRepo;
    private final GuestCountOptionRepository guestRepo;
    private final CountryOptionRepository countryRepo;

    public BookingOptionsSeeder(BookingAgencyRepository agencyRepo, CustomerTypeRepository customerTypeRepo,
                                GuestCountOptionRepository guestRepo, CountryOptionRepository countryRepo) {
        this.agencyRepo = agencyRepo; this.customerTypeRepo = customerTypeRepo; this.guestRepo = guestRepo; this.countryRepo = countryRepo;
    }

    @PostConstruct
    @Transactional
    public void seed() {
        seedAgencies();
        seedCustomerTypes();
        seedGuestCounts();
        seedCountries();
    }

    private void seedAgencies() {
        if (agencyRepo.count() > 0) return;
        List<BookingAgencyOption> all = List.of(
                new BookingAgencyOption("direct", "Direct / Website", "🌐", true, 1),
                new BookingAgencyOption("abnb", "AirBnB", "🏠", true, 2),
                new BookingAgencyOption("bookingcom", "Booking.com", "🔵", true, 3),
                new BookingAgencyOption("walkin", "Walk-in", "🚶", true, 4),
                new BookingAgencyOption("vrbo", "Vrbo", "🏖️", true, 5),
                new BookingAgencyOption("expedia", "Expedia", "✈️", true, 6),
                new BookingAgencyOption("agoda", "Agoda", "🏨", true, 7),
                new BookingAgencyOption("tripcom", "Trip.com", "🧳", true, 8),
                new BookingAgencyOption("hotelscom", "Hotels.com", "🛎️", true, 9),
                new BookingAgencyOption("tui", "TUI", "🌴", true, 10),
                new BookingAgencyOption("jet2holidays", "Jet2holidays", "☀️", true, 11)
        );
        agencyRepo.saveAll(all);
        log.info("Seeded default booking agencies: {}", all.size());
    }

    private void seedCustomerTypes() {
        if (customerTypeRepo.count() > 0) return;
        List<CustomerTypeOption> all = List.of(
                new CustomerTypeOption("NORMAL", "Normal", "🙂", true, 1),
                new CustomerTypeOption("GENIUS", "Genius", "⭐", true, 2),
                new CustomerTypeOption("BUSINESS", "Business", "💼", true, 3),
                new CustomerTypeOption("VIP", "VIP", "👑", true, 4)
        );
        customerTypeRepo.saveAll(all);
        log.info("Seeded default customer types: {}", all.size());
    }

    private void seedGuestCounts() {
        if (guestRepo.count() > 0) return;
        List<GuestCountOptionValue> all = List.of(
                new GuestCountOptionValue(1, "1P", "👤", true, 1),
                new GuestCountOptionValue(2, "2P", "👥", true, 2),
                new GuestCountOptionValue(3, "3P", "👨‍👩‍👦", true, 3),
                new GuestCountOptionValue(4, "4P", "👨‍👩‍👧‍👦", true, 4),
                new GuestCountOptionValue(5, "5P", "🧑‍🤝‍🧑", true, 5),
                new GuestCountOptionValue(6, "6P", "🏘️", true, 6)
        );
        guestRepo.saveAll(all);
        log.info("Seeded default guest count options: {}", all.size());
    }

    private void seedCountries() {
        if (countryRepo.count() > 0) return;
        List<CountryOption> all = new ArrayList<>();
        for (String code : Locale.getISOCountries()) {
            String label = new Locale("", code).getDisplayCountry(Locale.ENGLISH);
            all.add(new CountryOption(code, label, true, null));
        }
        all.sort(Comparator.comparing(CountryOption::getLabel, String.CASE_INSENSITIVE_ORDER));
        countryRepo.saveAll(all);
        log.info("Seeded default countries: {}", all.size());
    }
}
