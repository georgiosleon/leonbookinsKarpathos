package com.leonsoft.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.leonsoft.api.BookingAgencyRequest;
import com.leonsoft.api.BookingAgencyUpdateRequest;
import com.leonsoft.models.BookingAgency;
import com.leonsoft.repositories.BookingAgencyRepository;
import com.leonsoft.repositories.BookingRepository;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@ExtendWith(MockitoExtension.class)
class BookingAgencyServiceTest {

    @Mock
    private BookingAgencyRepository repository;
    @Mock
    private BookingRepository bookingRepository;
    @InjectMocks
    private BookingAgencyService service;

    @Test
    void createsAgency() {
        when(repository.existsByNameIgnoreCase("AirBnB")).thenReturn(false);
        when(repository.save(any(BookingAgency.class))).thenAnswer(i -> i.getArgument(0));

        BookingAgency result = service.create(new BookingAgencyRequest("  AirBnB  ", null));

        assertEquals("AirBnB", result.getName());
        assertNotNull(result.getId());
        assertEquals(1, result.getDisplayOrder());
        verify(repository).save(any(BookingAgency.class));
    }

    @Test
    void rejectsDuplicateNameOnUpdate() {
        BookingAgency existing = new BookingAgency("a1", "Walk-in");
        when(repository.findById("a1")).thenReturn(Optional.of(existing));
        when(repository.existsByNameIgnoreCaseAndIdNot("AirBnB", "a1")).thenReturn(true);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.update("a1", new BookingAgencyUpdateRequest("AirBnB", true, null)));

        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
    }

    @Test
    void rejectsDeleteWhenUsedByBookings() {
        BookingAgency agency = new BookingAgency("a1", "AirBnB");
        when(repository.findById("a1")).thenReturn(Optional.of(agency));
        when(bookingRepository.existsByAgency("a1")).thenReturn(true);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () -> service.delete("a1"));

        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
    }
}
