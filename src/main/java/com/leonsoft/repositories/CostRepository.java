package com.leonsoft.repositories;
import com.leonsoft.models.Cost;
import java.util.List;
import org.springframework.data.repository.CrudRepository;
public interface CostRepository extends CrudRepository<Cost, String> {
    List<Cost> findByBookingIdOrderByCostDateAsc(String bookingId);
    void deleteByBookingId(String bookingId);
}
