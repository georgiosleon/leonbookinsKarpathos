package com.leonsoft.repositories;

import com.leonsoft.models.CategoryDefinition;
import java.util.List;
import org.springframework.data.repository.CrudRepository;

public interface CategoryDefinitionRepository extends CrudRepository<CategoryDefinition, String> {
    List<CategoryDefinition> findAllByOrderByKindAscDisplayOrderAscLabelAsc();
    List<CategoryDefinition> findByActiveTrueOrderByKindAscDisplayOrderAscLabelAsc();
}
