package com.leonsoft.services;

import com.leonsoft.api.FeeRuleRequest;
import com.leonsoft.api.FeeSuggestionResponse;
import com.leonsoft.models.Asset;
import com.leonsoft.models.FeeRule;
import com.leonsoft.repositories.AssetRepository;
import com.leonsoft.repositories.FeeRuleRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.MonthDay;
import java.time.format.DateTimeFormatter;
import java.time.format.ResolverStyle;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class FeeRuleService {
    private static final DateTimeFormatter MMDD = DateTimeFormatter.ofPattern("MM-dd").withResolverStyle(ResolverStyle.STRICT);
    private final FeeRuleRepository repo;
    private final AssetRepository assetRepository;
    private final AuditService auditService;

    public FeeRuleService(FeeRuleRepository repo, AssetRepository assetRepository, AuditService auditService) {
        this.repo = repo;
        this.assetRepository = assetRepository;
        this.auditService = auditService;
    }

    public List<FeeRule> getAll() { return repo.findAllByOrderByDisplayOrderAsc(); }

    public FeeRule create(FeeRuleRequest req) {
        FeeRule r = new FeeRule();
        r.setId(UUID.randomUUID().toString());
        apply(r, req);
        FeeRule saved = repo.save(r);
        auditService.record("CREATE", "FeeRule", saved.getId(), saved.getName());
        return saved;
    }

    public FeeRule update(String id, FeeRuleRequest req) {
        FeeRule r = repo.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Rule not found."));
        apply(r, req);
        FeeRule saved = repo.save(r);
        auditService.record("UPDATE", "FeeRule", saved.getId(), saved.getName());
        return saved;
    }

    public void delete(String id) {
        FeeRule r = repo.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Rule not found."));
        repo.deleteById(id);
        auditService.record("DELETE", "FeeRule", id, r.getName());
    }

    private void apply(FeeRule r, FeeRuleRequest req) {
        String seasonStart = blank(req.seasonStartMmdd());
        String seasonEnd = blank(req.seasonEndMmdd());
        if ((seasonStart == null) != (seasonEnd == null)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Season start and end must both be set (MM-DD).");
        }
        validateMmdd(seasonStart);
        validateMmdd(seasonEnd);
        String attrKey = blank(req.appliesToAttributeKey());
        String attrValue = blank(req.appliesToAttributeValue());
        if (attrValue != null && attrKey == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Attribute value requires an attribute key.");
        }
        String unit = req.unit().trim().toUpperCase(java.util.Locale.ROOT);
        if (!List.of("PER_NIGHT", "PER_DAY", "FLAT", "PER_GUEST", "PER_GUEST_PER_NIGHT").contains(unit)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported unit: " + req.unit());
        }
        String valueType = blank(req.valueType()) == null ? "FIXED" : req.valueType().trim().toUpperCase(java.util.Locale.ROOT);
        if (!List.of("FIXED", "PERCENT_GROSS", "PERCENT_NET").contains(valueType)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported value type: " + req.valueType());
        }
        if (req.value() == null || req.value().signum() < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Amount must be >= 0.");
        }
        if (valueType.startsWith("PERCENT_") && req.value().compareTo(new BigDecimal("100")) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Percent value must be between 0 and 100.");
        }
        r.setName(req.name().trim());
        r.setCategory(blank(req.category()));
        r.setActive(req.active());
        r.setAppliesToAssetType(blank(req.appliesToAssetType()));
        r.setAppliesToAssetId(blank(req.appliesToAssetId()));
        r.setAppliesToAttributeKey(attrKey);
        r.setAppliesToAttributeValue(attrValue);
        r.setSeasonStartMmdd(seasonStart);
        r.setSeasonEndMmdd(seasonEnd);
        r.setUnit(unit);
        r.setValueType(valueType);
        r.setValue(valueType.startsWith("PERCENT_") ? req.value().setScale(2, java.math.RoundingMode.HALF_UP) : BookingsUtils.normalizeMoney(req.value()));
        r.setDisplayOrder(req.displayOrder());
        String lineKind = blank(req.lineKind()) == null ? "PASSTHROUGH" : req.lineKind().trim().toUpperCase(java.util.Locale.ROOT);
        if (!List.of("PASSTHROUGH", "COST", "EXPENSE").contains(lineKind)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported line kind: " + req.lineKind());
        }
        if (req.validFrom() != null && req.validTo() != null && req.validTo().isBefore(req.validFrom())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "validTo must be on/after validFrom.");
        }
        r.setLineKind(lineKind);
        r.setValidFrom(req.validFrom());
        r.setValidTo(req.validTo());
        r.setExclusiveGroup(blank(req.exclusiveGroup()));
        r.setPriority(req.priority());
        String conditionsJson = blank(req.conditionsJson());
        if (conditionsJson != null) validateConditionsJson(conditionsJson);
        r.setConditionsJson(conditionsJson);
    }

    private static void validateMmdd(String value) {
        if (value == null) return;
        try {
            MonthDay.parse(value.trim(), MMDD);
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid season date (expected MM-DD): " + value);
        }
    }

    private static String blank(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    public List<FeeSuggestionResponse> suggest(String assetId, LocalDate start, LocalDate end) {
        return suggest(assetId, start, end, null);
    }

    public List<FeeSuggestionResponse> suggest(String assetId, LocalDate start, LocalDate end, BigDecimal grossTotal) {
        return suggest(assetId, start, end, grossTotal, 1, null);
    }

    public List<FeeSuggestionResponse> suggest(String assetId, LocalDate start, LocalDate end, BigDecimal grossTotal, Integer guests) {
        return suggest(assetId, start, end, grossTotal, guests, null);
    }

    public List<FeeSuggestionResponse> suggest(String assetId, LocalDate start, LocalDate end, BigDecimal grossTotal, Integer guests, BigDecimal netTotal) {
        if (assetId == null || assetId.isBlank() || start == null || end == null || !end.isAfter(start)) return List.of();
        Asset asset = assetRepository.findById(assetId).orElse(null);
        if (asset == null) return List.of();
        BigDecimal gross = grossTotal == null ? BigDecimal.ZERO : BookingsUtils.normalizeMoney(grossTotal);
        BigDecimal net = netTotal == null ? gross : BookingsUtils.normalizeMoney(netTotal);
        int guestCount = (guests == null || guests < 1) ? 1 : guests;
        List<FeeSuggestionResponse> out = new ArrayList<>();
        List<FeeRule> candidates = new ArrayList<>();
        for (FeeRule rule : repo.findByActiveTrueOrderByDisplayOrderAsc()) {
            if (!matchesAsset(rule, asset)) continue;
            if (!matchesValidity(rule, start, end)) continue;
            candidates.add(rule);
        }
        candidates = applyExclusiveGroups(candidates);

        for (FeeRule rule : candidates) {
            String unit = rule.getUnit() == null ? "PER_NIGHT" : rule.getUnit().trim().toUpperCase(java.util.Locale.ROOT);
            String valueType = rule.getValueType() == null ? "FIXED" : rule.getValueType().trim().toUpperCase(java.util.Locale.ROOT);
            boolean percentGross = "PERCENT_GROSS".equals(valueType);
            boolean percentNet = "PERCENT_NET".equals(valueType);
            boolean percent = percentGross || percentNet;
            long units = 0;
            if (percent || "FLAT".equals(unit)) {
                // Percent-of-gross and flat apply once if any eligible night matches season+validity.
                LocalDate d = start;
                while (d.isBefore(end)) {
                    if (matchesValidityDay(rule, d) && matchesSeason(d, rule.getSeasonStartMmdd(), rule.getSeasonEndMmdd())) { units = 1; break; }
                    d = d.plusDays(1);
                }
            } else if ("PER_GUEST".equals(unit)) {
                // Apply once per booking if any eligible night matches season+validity; amount is multiplied by guests.
                LocalDate d = start;
                while (d.isBefore(end)) {
                    if (matchesValidityDay(rule, d) && matchesSeason(d, rule.getSeasonStartMmdd(), rule.getSeasonEndMmdd())) { units = 1; break; }
                    d = d.plusDays(1);
                }
            } else if ("PER_NIGHT".equals(unit) || "PER_DAY".equals(unit) || "PER_GUEST_PER_NIGHT".equals(unit)) {
                LocalDate d = start;
                while (d.isBefore(end)) {
                    if (matchesValidityDay(rule, d) && matchesSeason(d, rule.getSeasonStartMmdd(), rule.getSeasonEndMmdd())) units++;
                    d = d.plusDays(1);
                }
            } else {
                continue;
            }
            if (units <= 0) continue;
            BigDecimal rate = rule.getValue() == null ? BigDecimal.ZERO : rule.getValue();
            BigDecimal amount;
            String unitLabel;
            if (percentGross) {
                amount = BookingsUtils.normalizeMoney(gross.multiply(rate).divide(new BigDecimal("100"), 2, java.math.RoundingMode.HALF_UP));
                unitLabel = rate.stripTrailingZeros().toPlainString() + "% of gross (" + gross + ")";
            } else if (percentNet) {
                amount = BookingsUtils.normalizeMoney(net.multiply(rate).divide(new BigDecimal("100"), 2, java.math.RoundingMode.HALF_UP));
                unitLabel = rate.stripTrailingZeros().toPlainString() + "% of net (" + net + ")";
            } else if ("PER_GUEST".equals(unit)) {
                amount = BookingsUtils.normalizeMoney(rate.multiply(BigDecimal.valueOf(guestCount)));
                unitLabel = guestCount + " guest(s) x " + rate;
            } else if ("PER_GUEST_PER_NIGHT".equals(unit)) {
                long qty = units * (long) guestCount;
                amount = BookingsUtils.normalizeMoney(rate.multiply(BigDecimal.valueOf(qty)));
                unitLabel = units + " night(s) x " + guestCount + " guest(s) x " + rate;
            } else {
                amount = BookingsUtils.normalizeMoney(rate.multiply(BigDecimal.valueOf(units)));
                unitLabel = "PER_NIGHT".equals(unit) || "PER_DAY".equals(unit)
                        ? (units + " night(s) x " + rate)
                        : ("flat " + rate);
            }
            String seasonLabel = (rule.getSeasonStartMmdd() != null && rule.getSeasonEndMmdd() != null)
                    ? " [" + rule.getSeasonStartMmdd() + ".." + rule.getSeasonEndMmdd() + "]" : "";
            if (amount.signum() < 0) amount = BigDecimal.ZERO.setScale(2);
            String lineKind = rule.getLineKind() == null || rule.getLineKind().isBlank() ? "PASSTHROUGH" : rule.getLineKind();
            out.add(new FeeSuggestionResponse(rule.getName(), amount, unitLabel + seasonLabel, rule.getId(), rule.getCategory(), lineKind));
        }
        return mergeByName(out);
    }

    private boolean matchesAsset(FeeRule rule, Asset asset) {
        String ruleAssetId = rule.getAppliesToAssetId();
        if (ruleAssetId != null && !ruleAssetId.isBlank() && !ruleAssetId.equals(asset.getId())) return false;
        String type = rule.getAppliesToAssetType();
        if (type != null && !type.isBlank() && !type.equalsIgnoreCase(asset.getAssetType())) return false;
        // Multi-condition AND (conditionsJson) takes precedence if present; else legacy single key/value.
        String json = blank(rule.getConditionsJson());
        if (json != null) {
            return matchesConditionsJson(json, asset);
        }
        String key = rule.getAppliesToAttributeKey();
        if (key == null || key.isBlank()) return true;
        return matchesCondition(asset, key, rule.getAppliesToAttributeValue());
    }

    private boolean matchesConditionsJson(String json, Asset asset) {
        try {
            tools.jackson.databind.JsonNode arr = parseConditionsJson(json);
            if (arr == null || arr.isEmpty()) return true;
            for (tools.jackson.databind.JsonNode c : arr) {
                String key = c.path("key").asText(null);
                String value = c.path("value").asText(null);
                if (key == null || key.isBlank()) continue;
                if (!matchesCondition(asset, key, value)) return false;
            }
            return true;
        } catch (Exception e) {
            return false; // invalid JSON => do not apply silently
        }
    }

    private void validateConditionsJson(String json) {
        try {
            tools.jackson.databind.JsonNode arr = parseConditionsJson(json);
            if (arr == null || !arr.isArray()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Conditions JSON must be an array.");
            }
            for (tools.jackson.databind.JsonNode c : arr) {
                if (!c.isObject()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Each condition must be an object with key/value.");
                String key = c.path("key").asText("");
                if (key == null || key.isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Each condition needs a non-empty key.");
            }
        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid conditions JSON: " + e.getMessage());
        }
    }

    private tools.jackson.databind.JsonNode parseConditionsJson(String json) throws Exception {
        tools.jackson.databind.ObjectMapper om = new tools.jackson.databind.ObjectMapper();
        return om.readTree(json);
    }

    private boolean matchesCondition(Asset asset, String key, String expected) {
        String actual = asset.getAttributes().get(key);
        if (actual == null && "climate_fee_type".equals(key)) actual = asset.getClimateFeeType();
        if (actual == null) return expected == null || expected.isBlank();
        return expected == null || expected.isBlank() || expected.equalsIgnoreCase(actual);
    }

    private List<FeeSuggestionResponse> mergeByName(List<FeeSuggestionResponse> suggestions) {
        List<FeeSuggestionResponse> merged = new ArrayList<>();
        for (FeeSuggestionResponse s : suggestions) {
            int idx = -1;
            for (int i = 0; i < merged.size(); i++) {
                FeeSuggestionResponse m = merged.get(i);
                boolean sameRule = s.sourceRuleId() != null && s.sourceRuleId().equals(m.sourceRuleId());
                boolean sameNameKind = s.sourceRuleId() == null && m.sourceRuleId() == null
                        && m.name().equalsIgnoreCase(s.name()) && safe(m.lineKind()).equals(safe(s.lineKind()));
                if (sameRule || sameNameKind) { idx = i; break; }
            }
            if (idx >= 0) {
                FeeSuggestionResponse prev = merged.get(idx);
                merged.set(idx, new FeeSuggestionResponse(prev.name(),
                        BookingsUtils.normalizeMoney(prev.amount().add(s.amount())),
                        prev.note() + "; " + s.note(), prev.sourceRuleId(),
                        prev.category() != null ? prev.category() : s.category(),
                        prev.lineKind() != null ? prev.lineKind() : s.lineKind()));
            } else {
                merged.add(s);
            }
        }
        return merged;
    }

    private static String safe(String v) { return v == null ? "" : v; }

    private boolean matchesValidity(FeeRule rule, LocalDate start, LocalDate end) {
        LocalDate from = rule.getValidFrom();
        LocalDate to = rule.getValidTo();
        // Overlap check: booking [start,end) must intersect validity [from,to]
        if (from != null && end.minusDays(1).isBefore(from)) return false;
        if (to != null && start.isAfter(to)) return false;
        return true;
    }

    private boolean matchesValidityDay(FeeRule rule, LocalDate day) {
        LocalDate from = rule.getValidFrom();
        LocalDate to = rule.getValidTo();
        if (from != null && day.isBefore(from)) return false;
        if (to != null && day.isAfter(to)) return false;
        return true;
    }

    private List<FeeRule> applyExclusiveGroups(List<FeeRule> rules) {
        List<FeeRule> out = new ArrayList<>();
        java.util.Map<String, FeeRule> winnerByGroup = new java.util.LinkedHashMap<>();
        java.util.Map<String, Integer> winnerIndex = new java.util.LinkedHashMap<>();
        for (int i = 0; i < rules.size(); i++) {
            FeeRule r = rules.get(i);
            String g = blank(r.getExclusiveGroup());
            if (g == null) { out.add(r); continue; }
            FeeRule prev = winnerByGroup.get(g);
            if (prev == null || isBetterRule(r, prev)) {
                winnerByGroup.put(g, r);
                winnerIndex.put(g, i);
            }
        }
        // Insert winners at their first-seen group position for stable ordering.
        java.util.List<java.util.Map.Entry<String,Integer>> winners = new ArrayList<>(winnerIndex.entrySet());
        winners.sort(java.util.Comparator.comparingInt(java.util.Map.Entry::getValue));
        for (java.util.Map.Entry<String,Integer> w : winners) out.add(winnerByGroup.get(w.getKey()));
        return out;
    }

    private boolean isBetterRule(FeeRule candidate, FeeRule current) {
        int p = Integer.compare(rulePriority(candidate), rulePriority(current));
        if (p != 0) return p > 0;
        int d1 = candidate.getDisplayOrder() == null ? Integer.MAX_VALUE : candidate.getDisplayOrder();
        int d2 = current.getDisplayOrder() == null ? Integer.MAX_VALUE : current.getDisplayOrder();
        return d1 < d2;
    }

    private int rulePriority(FeeRule r) { return r.getPriority() == null ? 0 : r.getPriority(); }

    public static boolean matchesSeason(LocalDate date, String startMmdd, String endMmdd) {
        if (startMmdd == null || startMmdd.isBlank() || endMmdd == null || endMmdd.isBlank()) return true;
        try {
            MonthDay start = MonthDay.parse(startMmdd.trim(), MMDD);
            MonthDay end = MonthDay.parse(endMmdd.trim(), MMDD);
            MonthDay d = MonthDay.from(date);
            if (!start.isAfter(end)) return !d.isBefore(start) && !d.isAfter(end);
            return !d.isBefore(start) || !d.isAfter(end);
        } catch (Exception e) {
            return true;
        }
    }
}
