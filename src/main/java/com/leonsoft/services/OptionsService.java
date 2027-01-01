package com.leonsoft.services;

import com.leonsoft.api.AssetResponse;
import com.leonsoft.models.Asset;
import com.leonsoft.models.AssetType;
import com.leonsoft.models.BookingStatus;
import com.leonsoft.models.ExpenseCategoryOption;
import com.leonsoft.repositories.AssetRepository;
import com.leonsoft.models.AssetAttributeDefinition;
import com.leonsoft.models.CategoryDefinition;
import com.leonsoft.repositories.AssetAttributeDefinitionRepository;
import com.leonsoft.repositories.CategoryDefinitionRepository;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

/** Single server-side catalog for asset types, asset attributes, option lists and plugin capabilities. */
@Service
public class OptionsService {
    public record OptionItem(String id, String label, String emoji, boolean active, Integer displayOrder) {}
    public record AttributeField(String key, String label, String type, List<OptionItem> options) {}
    public record AssetTypeConfig(String id, String label, String emoji, boolean preventOverlap,
                                  boolean housekeeping, boolean statutoryReports, List<AttributeField> attributeFields) {}

    public record OptionsResponse(
            List<AssetTypeConfig> assetTypes,
            List<AssetResponse> assets,
            List<OptionItem> statuses,
            List<OptionItem> housekeepingStatuses,
            List<OptionItem> paymentMethods,
            List<OptionItem> costCategories,
            List<OptionItem> passThroughNames,
            List<OptionItem> expenseCategories,
            List<CategoryDefinition> categoryDefinitions,
            List<OptionItem> customerTypes,
            List<OptionItem> guestCounts,
            List<OptionItem> agencies,
            List<OptionItem> countries,
            Map<String, List<StatutoryReportPlugin.StatutoryReportLink>> statutoryReports) {}

    // agency emojis are now stored in DB (booking_agencies).

    private static final List<OptionItem> PAYMENT_METHODS = List.of(
            item("Cash"), item("Bank transfer"), item("Card"), item("PayPal"), item("Other"));

    private static final List<OptionItem> PASS_THROUGH_NAMES = List.of(
            item("Climate fee"), item("City tax"), item("Stayover fee"), item("VAT"), item("Other fee"));

    private static final List<OptionItem> HOUSEKEEPING = List.of(
            new OptionItem("CLEAN", "Clean", "✅", true, 1),
            new OptionItem("DIRTY", "Dirty", "🧹", true, 2));

    private static final List<OptionItem> YES_NO = List.of(
            new OptionItem("no", "No", null, true, 1),
            new OptionItem("yes", "Yes", null, true, 2));

    private final AssetRepository assetRepository;
    private final CategoryDefinitionRepository categoryRepository;
    private final AssetAttributeDefinitionRepository attributeDefinitionRepository;
    private final BookingAgencyService bookingAgencyService;
    private final CustomerTypeService customerTypeService;
    private final GuestCountOptionService guestCountOptionService;
    private final CountryOptionService countryOptionService;
    private final List<StatutoryReportPlugin> plugins;

    public OptionsService(AssetRepository assetRepository, CategoryDefinitionRepository categoryRepository,
                          AssetAttributeDefinitionRepository attributeDefinitionRepository,
                          BookingAgencyService bookingAgencyService, CustomerTypeService customerTypeService,
                          GuestCountOptionService guestCountOptionService, CountryOptionService countryOptionService,
                          List<StatutoryReportPlugin> plugins) {
        this.assetRepository = assetRepository;
        this.categoryRepository = categoryRepository;
        this.attributeDefinitionRepository = attributeDefinitionRepository;
        this.bookingAgencyService = bookingAgencyService;
        this.customerTypeService = customerTypeService;
        this.guestCountOptionService = guestCountOptionService;
        this.countryOptionService = countryOptionService;
        this.plugins = plugins;
    }

    public OptionsResponse getAll() {
        List<AssetResponse> assets = assetRepository.findAllOrderedForDisplay().stream().map(AssetResponse::from).toList();
        List<AssetTypeConfig> types = AssetType.all().stream()
                .map(d -> new AssetTypeConfig(d.id(), d.label(), d.emoji(), d.preventOverlap(), d.housekeeping(),
                        d.statutoryReports(), attributeFieldsFor(d.id())))
                .toList();
        Map<String, List<StatutoryReportPlugin.StatutoryReportLink>> statutory = new LinkedHashMap<>();
        for (StatutoryReportPlugin plugin : plugins) {
            statutory.put(plugin.assetType(), plugin.reportLinks());
        }
        List<CategoryDefinition> categoryDefs = categoryRepository.findAllByOrderByKindAscDisplayOrderAscLabelAsc();
        return new OptionsResponse(
                types,
                assets,
                statuses(),
                HOUSEKEEPING,
                PAYMENT_METHODS,
                categoryItems(categoryDefs, CategoryDefinition.KIND_BOOKING_COST),
                categoryItems(categoryDefs, CategoryDefinition.KIND_PASSTHROUGH),
                categoryItems(categoryDefs, CategoryDefinition.KIND_EXPENSE),
                categoryDefs,
                customerTypes(),
                guestCounts(),
                agencies(),
                countries(),
                statutory);
    }

    private static List<OptionItem> categoryItems(List<CategoryDefinition> defs, String kind) {
        List<OptionItem> out = new ArrayList<>();
        int i = 0;
        for (CategoryDefinition c : defs) {
            if (!kind.equals(c.getKind())) continue;
            out.add(new OptionItem(c.getId(), c.getLabel(), c.getIcon(), c.isActive(), c.getDisplayOrder() == null ? ++i : c.getDisplayOrder()));
        }
        return out;
    }

    // Attribute schema is config-driven (asset_attribute_definitions). Global defs apply to all asset types; type-specific override by key.
    private List<AttributeField> attributeFieldsFor(String type) {
        List<AssetAttributeDefinition> global = attributeDefinitionRepository.findByAssetTypeIsNullOrderByDisplayOrderAscLabelAsc();
        List<AssetAttributeDefinition> specific = attributeDefinitionRepository.findByAssetTypeOrderByDisplayOrderAscLabelAsc(type);
        if (global.isEmpty() && specific.isEmpty()) return fallbackAttributeFields(type);
        Map<String, AssetAttributeDefinition> merged = new LinkedHashMap<>();
        for (AssetAttributeDefinition d : global) merged.put(d.getId(), d);
        for (AssetAttributeDefinition d : specific) merged.put(d.getId(), d); // type-specific overrides
        List<AttributeField> out = new ArrayList<>();
        for (AssetAttributeDefinition d : merged.values()) {
            if (!d.isActive()) continue;
            List<OptionItem> opts = (d.getOptions() == null || d.getOptions().isEmpty())
                    ? ("boolean".equals(d.getFieldType()) ? YES_NO : List.of())
                    : d.getOptions().stream().map(o -> new OptionItem(o.getId(), o.getLabel(), null, true, o.getDisplayOrder())).toList();
            out.add(new AttributeField(d.getId(), d.getLabel(), d.getFieldType(), opts));
        }
        return out;
    }

    private static List<AttributeField> fallbackAttributeFields(String type) {
        if (!AssetType.ROOMS.equals(type)) return List.of();
        return List.of(
                new AttributeField("housekeeping_status", "Housekeeping status", "select", HOUSEKEEPING),
                new AttributeField("ama_number", "AMA number", "text", List.of()),
                new AttributeField("tax_profile", "Tax profile", "select", List.of(
                        new OptionItem("INDIVIDUAL_1_2", "Individual 1-2 properties", null, true, 1),
                        new OptionItem("BUSINESS_3PLUS_OR_COMPANY", "Business 3+ / company", null, true, 2))),
                new AttributeField("climate_fee_type", "Climate fee type", "select", List.of(
                        new OptionItem("APARTMENT_ROOM", "Apartment / room", null, true, 1),
                        new OptionItem("DETACHED_LT_80", "Detached house <= 80 sqm", null, true, 2),
                        new OptionItem("DETACHED_GT_80", "Detached house > 80 sqm", null, true, 3))),
                new AttributeField("vat_applicable", "VAT applicable", "boolean", YES_NO),
                new AttributeField("stayover_fee_applicable", "Stayover fee applicable", "boolean", YES_NO));
    }

    private static List<OptionItem> statuses() {
        List<OptionItem> out = new ArrayList<>();
        out.add(new OptionItem("active", "Active", "🔵", true, 1));
        out.add(new OptionItem("paid", "Paid", "✅", true, 2));
        out.add(new OptionItem("closed", "Closed", "⚫", true, 3));
        out.add(new OptionItem("cancelled", "Cancelled", "🔴", true, 4));
        return out;
    }

    private static List<OptionItem> expenseCategories() {
        return ExpenseCategoryOption.ALL.stream()
                .map(c -> new OptionItem(c.id(), c.label(), c.emoji(), true, null))
                .toList();
    }

    private static List<OptionItem> passThroughNames() {
        List<OptionItem> out = new ArrayList<>(PASS_THROUGH_NAMES);
        return out;
    }

    private List<OptionItem> customerTypes() {
        return customerTypeService.getAll().stream()
                .map(c -> new OptionItem(c.getId(), c.getLabel(), c.getEmoji(), c.isActive(), c.getDisplayOrder()))
                .toList();
    }

    private List<OptionItem> guestCounts() {
        return guestCountOptionService.getAll().stream()
                .map(g -> new OptionItem(String.valueOf(g.getValue()), g.getLabel(), g.getEmoji(), g.isActive(), g.getDisplayOrder()))
                .toList();
    }

    private List<OptionItem> agencies() {
        return bookingAgencyService.getAll().stream()
                .map(a -> new OptionItem(a.getId(), a.name(), a.getEmoji(), a.isActive(), a.getDisplayOrder()))
                .toList();
    }

    private List<OptionItem> countries() {
        return countryOptionService.getAll().stream()
                .map(c -> new OptionItem(c.getId(), c.getLabel(), null, c.isActive(), c.getDisplayOrder()))
                .toList();
    }

    private static OptionItem item(String name) {
        return new OptionItem(name, name, null, true, null);
    }
}
