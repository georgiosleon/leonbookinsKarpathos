package com.leonsoft.services;

import com.leonsoft.models.CustomerTypeOption;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class CustomerTypeService {

    public List<CustomerTypeOption> getAll() {
        return CustomerTypeOption.ALL;
    }

    public Map<String, String> namesById() {
        return CustomerTypeOption.ALL.stream().collect(Collectors.toMap(CustomerTypeOption::id, CustomerTypeOption::label));
    }

    public CustomerTypeOption requireExisting(String id) {
        return CustomerTypeOption.find(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "The selected customer type is not available."));
    }
}
