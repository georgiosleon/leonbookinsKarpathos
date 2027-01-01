package com.leonsoft.services;

import com.leonsoft.api.ReportRunResult;
import com.leonsoft.models.ReportDefinition;
import java.time.LocalDate;
import java.util.Map;

public interface ReportPlugin {
    String id();
    boolean supports(ReportDefinition definition);
    ReportRunResult run(ReportDefinition definition, LocalDate from, LocalDate to, String assetId, String assetType, String groupBy, Map<String, Object> config);
}
