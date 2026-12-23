package com.leonsoft.repositories;
import com.leonsoft.models.BookingCost;
import java.util.List;
import org.springframework.data.repository.CrudRepository;
public interface BookingCostRepository extends CrudRepository<BookingCost, String> {
    List<BookingCost> findByBookingIdOrderByCostDateAsc(String bookingId);
    void deleteByBookingId(String bookingId);
}
