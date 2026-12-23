package com.leonsoft.services;

import com.leonsoft.models.GuestCountOptionValue;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class GuestCountOptionService {

    public List<GuestCountOptionValue> getAll() {
        return GuestCountOptionValue.ALL;
    }

    public GuestCountOptionValue requireExistingByValue(Integer value) {
        if (value == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selected guest count is not available.");
        }
        return GuestCountOptionValue.ALL.stream()
                .filter(option -> option.value() == value)
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selected guest count is not available."));
    }
}
