package com.leonsoft.api;

import java.util.List;
import java.util.Map;

public record ReportRunResult(
        String definitionId,
        String name,
        String kind,
        String groupBy,
        Map<String, Object> params,
        List<String> columns,
        List<Map<String, Object>> rows,
        Map<String, Object> totals,
        Map<String, Object> checks,
        List<Map<String, Object>> chartSeries
) {}
