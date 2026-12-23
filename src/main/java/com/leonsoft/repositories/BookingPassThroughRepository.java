package com.leonsoft.repositories;
import com.leonsoft.models.BookingPassThrough;
import java.util.List;
import org.springframework.data.repository.CrudRepository;
public interface BookingPassThroughRepository extends CrudRepository<BookingPassThrough, String> {
    List<BookingPassThrough> findByBookingId(String bookingId);
    void deleteByBookingId(String bookingId);
}
