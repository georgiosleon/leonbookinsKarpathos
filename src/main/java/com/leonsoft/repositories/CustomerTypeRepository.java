package com.leonsoft.repositories;
import com.leonsoft.models.CustomerTypeOption;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
public interface CustomerTypeRepository extends JpaRepository<CustomerTypeOption, String> {
    List<CustomerTypeOption> findAllByOrderByDisplayOrderAscLabelAsc();
    List<CustomerTypeOption> findByActiveTrueOrderByDisplayOrderAscLabelAsc();
}
