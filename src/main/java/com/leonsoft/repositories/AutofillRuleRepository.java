package com.leonsoft.repositories;

import com.leonsoft.models.AutofillRule;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AutofillRuleRepository extends JpaRepository<AutofillRule, String> {
    List<AutofillRule> findAllByOrderByPriorityAscNameAsc();
    List<AutofillRule> findByEnabledTrueOrderByPriorityAscNameAsc();
    boolean existsByNameIgnoreCase(String name);
}
