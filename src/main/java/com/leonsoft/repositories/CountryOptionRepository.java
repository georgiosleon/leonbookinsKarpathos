package com.leonsoft.repositories;
import com.leonsoft.models.CountryOption;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
public interface CountryOptionRepository extends JpaRepository<CountryOption, String> {
    List<CountryOption> findAllByOrderByLabelAsc();
    List<CountryOption> findByActiveTrueOrderByLabelAsc();
}
