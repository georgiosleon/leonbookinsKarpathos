package com.leonsoft.repositories;
import com.leonsoft.models.BookingAgencyOption;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
public interface BookingAgencyRepository extends JpaRepository<BookingAgencyOption, String> {
    List<BookingAgencyOption> findAllByOrderByDisplayOrderAscNameAsc();
    List<BookingAgencyOption> findByActiveTrueOrderByDisplayOrderAscNameAsc();
}
