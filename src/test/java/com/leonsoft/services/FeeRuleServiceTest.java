package com.leonsoft.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.leonsoft.api.FeeSuggestionResponse;
import com.leonsoft.models.Asset;
import com.leonsoft.models.FeeRule;
import com.leonsoft.repositories.AssetRepository;
import com.leonsoft.repositories.FeeRuleRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class FeeRuleServiceTest {

    private FeeRuleRepository repo;
    private AssetRepository assetRepo;
    private FeeRuleService service;

    @BeforeEach
    void setUp() {
        repo = mock(FeeRuleRepository.class);
        assetRepo = mock(AssetRepository.class);
        AuditService audit = mock(AuditService.class);
        service = new FeeRuleService(repo, assetRepo, audit);
    }

    @Test
    void perNight_rule_multiplies_by_nights() {
        Asset apt = asset("a1", "rooms", "APT 1");
        apt.setClimateFeeType("APARTMENT_ROOM");
        when(assetRepo.findById("a1")).thenReturn(Optional.of(apt));
        when(repo.findByActiveTrueOrderByDisplayOrderAsc()).thenReturn(List.of(
                rule("r1", "Climate fee", "rooms", null, "climate_fee_type", "APARTMENT_ROOM", "04-01", "10-31", "PER_NIGHT", 800)));

        List<FeeSuggestionResponse> out = service.suggest("a1", LocalDate.of(2026, 6, 10), LocalDate.of(2026, 6, 13));

        assertThat(out).hasSize(1);
        assertThat(out.get(0).name()).isEqualTo("Climate fee");
        assertThat(out.get(0).amount()).isEqualByComparingTo("24.00"); // 3 nights * 8.00
    }

    @Test
    void season_proration_counts_only_matching_nights() {
        Asset apt = asset("a1", "rooms", "APT 1");
        when(assetRepo.findById("a1")).thenReturn(Optional.of(apt));
        // Season ends 03-31, booking crosses boundary: 2 nights in March, 2 in April
        when(repo.findByActiveTrueOrderByDisplayOrderAsc()).thenReturn(List.of(
                rule("r1", "Winter fee", "rooms", null, null, null, "11-01", "03-31", "PER_NIGHT", 400)));

        List<FeeSuggestionResponse> out = service.suggest("a1", LocalDate.of(2026, 3, 30), LocalDate.of(2026, 4, 3));

        assertThat(out).hasSize(1);
        assertThat(out.get(0).amount()).isEqualByComparingTo("8.00"); // 2 nights (Mar 30, Mar 31) * 4.00
    }

    @Test
    void year_wrap_season_matches() {
        Asset apt = asset("a1", "rooms", "APT 1");
        when(assetRepo.findById("a1")).thenReturn(Optional.of(apt));
        when(repo.findByActiveTrueOrderByDisplayOrderAsc()).thenReturn(List.of(
                rule("r1", "Winter", "rooms", null, null, null, "11-01", "03-31", "PER_NIGHT", 200)));

        List<FeeSuggestionResponse> out = service.suggest("a1", LocalDate.of(2026, 12, 30), LocalDate.of(2027, 1, 2));

        assertThat(out).hasSize(1);
        assertThat(out.get(0).amount()).isEqualByComparingTo("6.00"); // 3 nights * 2.00
    }

    @Test
    void flat_rule_applies_once() {
        Asset boat = asset("b1", "boats", "Blue Boat");
        when(assetRepo.findById("b1")).thenReturn(Optional.of(boat));
        when(repo.findByActiveTrueOrderByDisplayOrderAsc()).thenReturn(List.of(
                rule("r1", "Harbor fee", "boats", null, null, null, null, null, "FLAT", 1200)));

        List<FeeSuggestionResponse> out = service.suggest("b1", LocalDate.of(2026, 6, 15), LocalDate.of(2026, 6, 17));

        assertThat(out).hasSize(1);
        assertThat(out.get(0).amount()).isEqualByComparingTo("12.00");
    }

    @Test
    void global_rule_applies_to_any_type() {
        Asset bike = asset("bk1", "bikes", "City Bike 1");
        when(assetRepo.findById("bk1")).thenReturn(Optional.of(bike));
        when(repo.findByActiveTrueOrderByDisplayOrderAsc()).thenReturn(List.of(
                rule("g1", "Service fee", null, null, null, null, null, null, "FLAT", 500)));

        List<FeeSuggestionResponse> out = service.suggest("bk1", LocalDate.of(2026, 6, 20), LocalDate.of(2026, 6, 22));

        assertThat(out).hasSize(1);
        assertThat(out.get(0).name()).isEqualTo("Service fee");
        assertThat(out.get(0).amount()).isEqualByComparingTo("5.00");
    }

    @Test
    void asset_specific_rule_applies_only_to_that_asset() {
        Asset a1 = asset("a1", "rooms", "APT 1");
        Asset a2 = asset("a2", "rooms", "APT 2");
        when(assetRepo.findById("a1")).thenReturn(Optional.of(a1));
        when(assetRepo.findById("a2")).thenReturn(Optional.of(a2));
        when(repo.findByActiveTrueOrderByDisplayOrderAsc()).thenReturn(List.of(
                rule("r1", "Special cleaning", "rooms", "a1", null, null, null, null, "FLAT", 2500)));

        assertThat(service.suggest("a1", LocalDate.of(2026, 6, 1), LocalDate.of(2026, 6, 3)))
                .singleElement().extracting(FeeSuggestionResponse::amount).isEqualTo(new BigDecimal("25.00"));
        assertThat(service.suggest("a2", LocalDate.of(2026, 6, 1), LocalDate.of(2026, 6, 3))).isEmpty();
    }

    @Test
    void attribute_mismatch_does_not_apply() {
        Asset apt = asset("a1", "rooms", "APT 1");
        apt.setClimateFeeType("APARTMENT_ROOM");
        when(assetRepo.findById("a1")).thenReturn(Optional.of(apt));
        when(repo.findByActiveTrueOrderByDisplayOrderAsc()).thenReturn(List.of(
                rule("r1", "Climate fee", "rooms", null, "climate_fee_type", "DETACHED_GT_80", "04-01", "10-31", "PER_NIGHT", 1500)));

        assertThat(service.suggest("a1", LocalDate.of(2026, 6, 10), LocalDate.of(2026, 6, 13))).isEmpty();
    }

    private static Asset asset(String id, String type, String name) {
        Asset a = new Asset();
        a.setId(id);
        a.setAssetType(type);
        a.setName(name);
        a.setActive(true);
        return a;
    }

    private static FeeRule rule(String id, String name, String assetType, String assetId,
                                String attrKey, String attrValue, String seasonStart, String seasonEnd,
                                String unit, long amountCents) {
        FeeRule r = new FeeRule();
        r.setId(id);
        r.setName(name);
        r.setActive(true);
        r.setAppliesToAssetType(assetType);
        r.setAppliesToAssetId(assetId);
        r.setAppliesToAttributeKey(attrKey);
        r.setAppliesToAttributeValue(attrValue);
        r.setSeasonStartMmdd(seasonStart);
        r.setSeasonEndMmdd(seasonEnd);
        r.setUnit(unit);
        r.setValue(BigDecimal.valueOf(amountCents, 2));
        r.setDisplayOrder(1);
        return r;
    }
}
