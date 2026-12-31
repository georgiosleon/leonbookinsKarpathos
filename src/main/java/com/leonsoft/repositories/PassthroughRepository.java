package com.leonsoft.repositories;
import com.leonsoft.models.Passthrough;
import java.util.List;
import org.springframework.data.repository.CrudRepository;
public interface PassthroughRepository extends CrudRepository<Passthrough, String> {
    List<Passthrough> findByBookingId(String bookingId);
    void deleteByBookingId(String bookingId);
}
