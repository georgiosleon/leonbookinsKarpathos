package com.leonsoft.plugins.rooms;

import com.leonsoft.api.ReportRunResult;
import com.leonsoft.models.ReportDefinition;
import com.leonsoft.services.ReportPlugin;
import java.time.LocalDate;
import java.util.*;

import org.springframework.stereotype.Component;

@Component
public class RoomsStatutoryReportPlugin implements ReportPlugin {
    @Override public String id() { return "rooms-statutory"; }

    @Override
    public boolean supports(ReportDefinition definition) {
        if (definition == null) return false;
        if ("STATUTORY_PLUGIN".equalsIgnoreCase(definition.getKind())) {
            // if pluginId specified in config, match it; otherwise support rooms type
            return true;
        }
        return false;
    }

    @Override
    public ReportRunResult run(ReportDefinition definition, LocalDate from, LocalDate to, String assetId, String assetType, String groupBy, Map<String, Object> config) {
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("from", from == null ? null : from.toString());
        params.put("to", to == null ? null : to.toString());
        params.put("assetId", assetId);
        params.put("assetType", assetType);
        params.put("groupBy", groupBy);

        List<Map<String, Object>> rows = new ArrayList<>();
        rows.add(row("STR Arrivals (AADE)", "/api/v1/rooms/statutory/str-arrivals", "PDF", "Monthly arrivals/declarations export"));
        rows.add(row("STR Accommodation Registry", "/api/v1/rooms/statutory/accommodation-registry", "PDF", "Accommodation registry export"));
        rows.add(row("STR Occupancy (AADE)", "/api/v1/rooms/statutory/str-occupancy", "PDF", "Monthly occupancy export"));
        rows.add(row("Climate Fee Monthly", "/api/v1/rooms/statutory/climate-fee/monthly", "PDF", "Monthly climate resilience fee report"));
        rows.add(row("Climate Fee Annual", "/api/v1/rooms/statutory/climate-fee/annual", "PDF", "Annual climate resilience fee report"));
        rows.add(row("Short Stay Registry (ETPA)", "/api/v1/rooms/statutory/short-stay-registry", "PDF", "Short stay registry export"));

        Map<String, Object> totals = new LinkedHashMap<>();
        totals.put("pluginId", id());
        totals.put("assetType", "rooms");
        totals.put("note", "Use the listed statutory endpoints for official PDF outputs.");

        return new ReportRunResult(definition.getId(), definition.getName(), "STATUTORY_PLUGIN", "none", params,
                List.of("report", "endpoint", "format", "description"), rows, totals, Map.of(), List.of());
    }

    private static Map<String, Object> row(String name, String endpoint, String format, String desc) {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("report", name);
        r.put("endpoint", endpoint);
        r.put("format", format);
        r.put("description", desc);
        return r;
    }
}
