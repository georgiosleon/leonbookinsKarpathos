package com.leonsoft.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.leonsoft.api.GuestCountOptionRequest;
import com.leonsoft.api.GuestCountOptionUpdateRequest;
import com.leonsoft.models.GuestCountOption;
import com.leonsoft.repositories.BookingRepository;
import com.leonsoft.repositories.GuestCountOptionRepository;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@ExtendWith(MockitoExtension.class)
class GuestCountOptionServiceTest {

    @Mock
    private GuestCountOptionRepository repository;
    @Mock
    private BookingRepository bookingRepository;
    @InjectMocks
    private GuestCountOptionService service;

    @Test
    void createsGuestCountOption() {
        when(repository.existsByValue(2)).thenReturn(false);
        when(repository.save(any(GuestCountOption.class))).thenAnswer(i -> i.getArgument(0));

        GuestCountOption result = service.create(new GuestCountOptionRequest(2, " 2P ", null));

        assertEquals(2, result.getValue());
        assertEquals("2P", result.getLabel());
        assertNotNull(result.getId());
        assertEquals(1, result.getDisplayOrder());
        verify(repository).save(any(GuestCountOption.class));
    }

    @Test
    void rejectsDuplicateValueOnUpdate() {
        GuestCountOption existing = new GuestCountOption("g1", 2, "2P");
        when(repository.findById("g1")).thenReturn(Optional.of(existing));
        when(repository.existsByValueAndIdNot(3, "g1")).thenReturn(true);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.update("g1", new GuestCountOptionUpdateRequest(3, "3P", true, null)));

        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
    }

    @Test
    void rejectsDeleteWhenUsedByBookings() {
        GuestCountOption option = new GuestCountOption("g1", 2, "2P");
        when(repository.findById("g1")).thenReturn(Optional.of(option));
        when(bookingRepository.existsByNumOfGuests(2)).thenReturn(true);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () -> service.delete("g1"));

        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
    }
}
