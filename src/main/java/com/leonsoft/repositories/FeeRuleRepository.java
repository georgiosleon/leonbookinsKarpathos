package com.leonsoft.repositories;

import com.leonsoft.models.FeeRule;
import java.util.List;
import org.springframework.data.repository.CrudRepository;

public interface FeeRuleRepository extends CrudRepository<FeeRule, String> {
    List<FeeRule> findAllByOrderByDisplayOrderAsc();
    List<FeeRule> findByActiveTrueOrderByDisplayOrderAsc();
}
