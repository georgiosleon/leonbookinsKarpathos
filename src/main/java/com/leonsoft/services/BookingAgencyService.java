package com.leonsoft.services;

import com.leonsoft.models.BookingAgencyOption;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class BookingAgencyService {

    public List<BookingAgencyOption> getAll() {
        return BookingAgencyOption.ALL;
    }

    public BookingAgencyOption requireExisting(String id) {
        return BookingAgencyOption.find(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selected agency does not exist."));
    }
}
