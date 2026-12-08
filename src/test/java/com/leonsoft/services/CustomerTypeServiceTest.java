package com.leonsoft.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.leonsoft.api.CustomerTypeRequest;
import com.leonsoft.api.CustomerTypeUpdateRequest;
import com.leonsoft.models.CustomerType;
import com.leonsoft.repositories.BookingRepository;
import com.leonsoft.repositories.CustomerTypeRepository;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@ExtendWith(MockitoExtension.class)
class CustomerTypeServiceTest {

    @Mock
    private CustomerTypeRepository repository;
    @Mock
    private BookingRepository bookingRepository;
    @InjectMocks
    private CustomerTypeService service;

    @Test
    void createsCustomerType() {
        when(repository.existsByNameIgnoreCase("VIP")).thenReturn(false);
        when(repository.save(any(CustomerType.class))).thenAnswer(i -> i.getArgument(0));

        CustomerType result = service.create(new CustomerTypeRequest("  VIP  ", null));

        assertEquals("VIP", result.getName());
        assertNotNull(result.getId());
        assertEquals(1, result.getDisplayOrder());
        verify(repository).save(any(CustomerType.class));
    }

    @Test
    void rejectsDuplicateNameOnCreate() {
        when(repository.existsByNameIgnoreCase("VIP")).thenReturn(true);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.create(new CustomerTypeRequest("VIP", null)));

        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
    }

    @Test
    void rejectsDeleteWhenUsedByBookings() {
        CustomerType ct = new CustomerType("ct1", "VIP");
        when(repository.findById("ct1")).thenReturn(Optional.of(ct));
        when(bookingRepository.existsByCustomerTypeId("ct1")).thenReturn(true);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () -> service.delete("ct1"));

        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
    }
}
