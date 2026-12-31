package com.leonsoft.repositories;
import com.leonsoft.models.Payment;
import java.util.List;
import org.springframework.data.repository.CrudRepository;
public interface PaymentRepository extends CrudRepository<Payment, String> {
    List<Payment> findByBookingIdOrderByPaymentDateAsc(String bookingId);
    void deleteByBookingId(String bookingId);
}
