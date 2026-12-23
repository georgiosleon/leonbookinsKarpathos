package com.leonsoft.services;

import com.leonsoft.api.PassThroughRuleRequest;
import com.leonsoft.api.PassThroughSuggestionResponse;
import com.leonsoft.models.PassThroughRule;
import com.leonsoft.models.Room;
import com.leonsoft.repositories.PassThroughRuleRepository;
import com.leonsoft.repositories.RoomRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.MonthDay;
import java.time.format.DateTimeFormatter;
import java.time.format.ResolverStyle;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PassThroughRuleService {
    private static final DateTimeFormatter MMDD = DateTimeFormatter.ofPattern("MM-dd").withResolverStyle(ResolverStyle.STRICT);
    private final PassThroughRuleRepository repo;
    private final RoomRepository roomRepository;
    public PassThroughRuleService(PassThroughRuleRepository repo, RoomRepository roomRepository) { this.repo = repo; this.roomRepository = roomRepository; }

    public List<PassThroughRule> getAll() { return repo.findAllByOrderByDisplayOrderAsc(); }

    public PassThroughRule create(PassThroughRuleRequest req) {
        PassThroughRule r = new PassThroughRule();
        r.setId(UUID.randomUUID().toString());
        apply(r, req);
        return repo.save(r);
    }

    public PassThroughRule update(String id, PassThroughRuleRequest req) {
        PassThroughRule r = repo.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Rule not found."));
        apply(r, req);
        return repo.save(r);
    }

    public void delete(String id) {
        if (!repo.existsById(id)) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Rule not found.");
        repo.deleteById(id);
    }

    private void apply(PassThroughRule r, PassThroughRuleRequest req) {
        r.setName(req.name().trim());
        r.setActive(req.active());
        r.setAppliesToRoomType(blank(req.appliesToRoomType()));
        r.setSeasonStartMmdd(blank(req.seasonStartMmdd()));
        r.setSeasonEndMmdd(blank(req.seasonEndMmdd()));
        r.setUnit(req.unit().trim());
        r.setAmountPerNight(BookingsUtils.normalizeMoney(req.amountPerNight()));
        r.setDisplayOrder(req.displayOrder());
    }
    private static String blank(String v) { return v == null || v.isBlank() ? null : v.trim(); }

    public List<PassThroughSuggestionResponse> suggest(String roomId, LocalDate start, LocalDate end) {
        if (roomId == null || roomId.isBlank() || start == null || end == null || !end.isAfter(start)) return List.of();
        Room room = roomRepository.findById(roomId).orElse(null);
        if (room == null) return List.of();
        // Rooms without an explicit classification follow the APARTMENT_ROOM schedule,
        // matching ClimateFeeRateService.
        String roomType = room.getClimateFeeType();
        if (roomType == null || roomType.isBlank()) roomType = "APARTMENT_ROOM";
        List<PassThroughRule> rules = repo.findByActiveTrueOrderByDisplayOrderAsc();
        List<PassThroughSuggestionResponse> out = new ArrayList<>();
        // group by rule name - sum across nights
        for (PassThroughRule rule : rules) {
            if (rule.getAppliesToRoomType() != null && !rule.getAppliesToRoomType().isBlank() && !rule.getAppliesToRoomType().equals(roomType)) continue;
            if (!"PER_NIGHT".equalsIgnoreCase(rule.getUnit())) continue;
            long nights = 0;
            LocalDate d = start;
            while (d.isBefore(end)) {
                if (matchesSeason(d, rule.getSeasonStartMmdd(), rule.getSeasonEndMmdd())) nights++;
                d = d.plusDays(1);
            }
            if (nights <= 0) continue;
            BigDecimal amount = BookingsUtils.normalizeMoney(rule.getAmountPerNight().multiply(BigDecimal.valueOf(nights)));
            String note = nights + " night(s) x " + rule.getAmountPerNight() + " (rule)";
            out.add(new PassThroughSuggestionResponse(rule.getName(), amount, note, rule.getId()));
        }
        // merge same-name suggestions
        List<PassThroughSuggestionResponse> merged = new ArrayList<>();
        for (PassThroughSuggestionResponse s : out) {
            int idx = -1;
            for (int i=0;i<merged.size();i++) if (merged.get(i).name().equalsIgnoreCase(s.name())) { idx=i; break; }
            if (idx >= 0) {
                PassThroughSuggestionResponse prev = merged.get(idx);
                merged.set(idx, new PassThroughSuggestionResponse(prev.name(), BookingsUtils.normalizeMoney(prev.amount().add(s.amount())), prev.note() + "; " + s.note(), prev.sourceRuleId()));
            } else merged.add(s);
        }
        return merged;
    }

    public static boolean matchesSeason(LocalDate date, String startMmdd, String endMmdd) {
        if (startMmdd == null || startMmdd.isBlank() || endMmdd == null || endMmdd.isBlank()) return true;
        try {
            MonthDay start = MonthDay.parse(startMmdd.trim(), MMDD);
            MonthDay end = MonthDay.parse(endMmdd.trim(), MMDD);
            MonthDay d = MonthDay.from(date);
            if (!start.isAfter(end)) {
                return !d.isBefore(start) && !d.isAfter(end);
            }
            // wraps year (e.g. 11-01..03-31)
            return !d.isBefore(start) || !d.isAfter(end);
        } catch (Exception e) {
            return true;
        }
    }
}
