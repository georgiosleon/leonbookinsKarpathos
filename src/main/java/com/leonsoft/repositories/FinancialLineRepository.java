package com.leonsoft.repositories;

import com.leonsoft.models.FinancialLine;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.repository.CrudRepository;

public interface FinancialLineRepository extends CrudRepository<FinancialLine, String> {
    List<FinancialLine> findAllByOrderByLineDateDesc();
    List<FinancialLine> findAllByBookingIdOrderByLineDateAsc(String bookingId);
    List<FinancialLine> findAllByLineDateBetweenOrderByLineDateDesc(LocalDate from, LocalDate to);
    void deleteAllByBookingIdAndKindNot(String bookingId, String kind);
}
