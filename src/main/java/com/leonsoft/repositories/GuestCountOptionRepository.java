package com.leonsoft.repositories;
import com.leonsoft.models.GuestCountOptionValue;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
public interface GuestCountOptionRepository extends JpaRepository<GuestCountOptionValue, Integer> {
    List<GuestCountOptionValue> findAllByOrderByDisplayOrderAscValueAsc();
    List<GuestCountOptionValue> findByActiveTrueOrderByDisplayOrderAscValueAsc();
}
