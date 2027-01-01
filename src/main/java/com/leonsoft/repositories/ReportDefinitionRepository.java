package com.leonsoft.repositories;

import com.leonsoft.models.ReportDefinition;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ReportDefinitionRepository extends JpaRepository<ReportDefinition, String> {
    List<ReportDefinition> findAllByOrderByDisplayOrderAscNameAsc();
    List<ReportDefinition> findByEnabledTrueOrderByDisplayOrderAscNameAsc();
}
