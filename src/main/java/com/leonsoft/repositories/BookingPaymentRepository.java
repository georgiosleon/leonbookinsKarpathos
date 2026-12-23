package com.leonsoft.repositories;
import com.leonsoft.models.BookingPayment;
import java.util.List;
import org.springframework.data.repository.CrudRepository;
public interface BookingPaymentRepository extends CrudRepository<BookingPayment, String> {
    List<BookingPayment> findByBookingIdOrderByPaymentDateAsc(String bookingId);
    void deleteByBookingId(String bookingId);
}
