package com.leonsoft.repositories;
import com.leonsoft.models.PassThroughRule;
import java.util.List;
import org.springframework.data.repository.CrudRepository;
public interface PassThroughRuleRepository extends CrudRepository<PassThroughRule, String> {
    List<PassThroughRule> findAllByOrderByDisplayOrderAsc();
    List<PassThroughRule> findByActiveTrueOrderByDisplayOrderAsc();
}
