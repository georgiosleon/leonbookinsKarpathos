package com.leonsoft.api;

import com.leonsoft.config.LoginRateLimiter;
import com.leonsoft.config.SecurityConfig;
import com.leonsoft.models.Expense;
import com.leonsoft.models.ExpenseCategory;
import com.leonsoft.repositories.BookingRepository;
import com.leonsoft.repositories.ExpenseCategoryRepository;
import com.leonsoft.repositories.ExpenseRepository;
import com.leonsoft.repositories.RoomRepository;
import com.leonsoft.repositories.UserRepository;
import com.leonsoft.services.ClimateFeeRateService;
import com.leonsoft.services.ExpenseCategoryService;
import com.leonsoft.services.ExpenseService;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {
        ExpenseController.class,
        ExpenseCategoryController.class,
        FinancialReportsController.class
})
@Import({SecurityConfig.class, LoginRateLimiter.class})
class FinancialEndpointsSecurityTest {

    private static final String[] READ_ENDPOINTS = {
            "/api/v1/expenses",
            "/api/v1/expense-categories",
            "/api/v1/financial-reports/profit?from=2026-01-01&to=2026-12-31",
            "/api/v1/financial-reports/str-declarations?month=2026-01",
            "/api/v1/financial-reports/climate-fee?month=2026-01"
    };

    private static final String[] PDF_ENDPOINTS = {
            "/api/v1/financial-reports/profit/pdf?from=2026-01-01&to=2026-12-31",
            "/api/v1/financial-reports/str-declarations/pdf?month=2026-01",
            "/api/v1/financial-reports/climate-fee/pdf?month=2026-01"
    };

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private UserRepository userRepository;
    @MockitoBean
    private ExpenseService expenseService;
    @MockitoBean
    private ExpenseCategoryService expenseCategoryService;
    @MockitoBean
    private BookingRepository bookingRepository;
    @MockitoBean
    private RoomRepository roomRepository;
    @MockitoBean
    private ExpenseRepository expenseRepository;
    @MockitoBean
    private ClimateFeeRateService climateFeeRateService;
    @MockitoBean
    private ExpenseCategoryRepository expenseCategoryRepository;

    @Test
    void financialEndpointsRequireAuthentication() throws Exception {
        for (String endpoint : READ_ENDPOINTS) {
            mockMvc.perform(get(endpoint)).andExpect(status().isUnauthorized());
        }
        for (String endpoint : PDF_ENDPOINTS) {
            mockMvc.perform(get(endpoint)).andExpect(status().isUnauthorized());
        }
    }

    @Test
    void nonAdminsCannotReadFinancialEndpoints() throws Exception {
        for (String role : new String[]{"GUEST", "OPERATOR"}) {
            for (String endpoint : READ_ENDPOINTS) {
                mockMvc.perform(get(endpoint).with(user("u").roles(role)))
                      .andExpect(status().isForbidden());
            }
            for (String endpoint : PDF_ENDPOINTS) {
                mockMvc.perform(get(endpoint).with(user("u").roles(role)))
                      .andExpect(status().isForbidden());
            }
        }
    }

    @Test
    void adminCanReadFinancialEndpoints() throws Exception {
        stubReports();
        for (String endpoint : READ_ENDPOINTS) {
            mockMvc.perform(get(endpoint).with(user("admin").roles("ADMIN")))
                  .andExpect(status().isOk());
        }
    }

    @Test
    void adminCanDownloadFinancialReportPdfs() throws Exception {
        stubReports();
        for (String endpoint : PDF_ENDPOINTS) {
            mockMvc.perform(get(endpoint).with(user("admin").roles("ADMIN")))
                  .andExpect(status().isOk());
        }
    }

    @Test
    void financialMutationsRequireAuthentication() throws Exception {
        mockMvc.perform(post("/api/v1/expenses").with(csrf()).contentType(MediaType.APPLICATION_JSON).content(validExpenseJson()))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(put("/api/v1/expenses/e1").with(csrf()).contentType(MediaType.APPLICATION_JSON).content(validExpenseJson()))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(delete("/api/v1/expenses/e1").with(csrf())).andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/expense-categories").with(csrf()).contentType(MediaType.APPLICATION_JSON).content(validCategoryJson()))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(put("/api/v1/expense-categories/c1").with(csrf()).contentType(MediaType.APPLICATION_JSON).content(validCategoryJson()))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(delete("/api/v1/expense-categories/c1").with(csrf())).andExpect(status().isUnauthorized());
    }

    @Test
    void nonAdminsCannotMutateFinancialData() throws Exception {
        for (String role : new String[]{"GUEST", "OPERATOR"}) {
            mockMvc.perform(post("/api/v1/expenses").with(user("u").roles(role)).with(csrf())
                            .contentType(MediaType.APPLICATION_JSON).content(validExpenseJson()))
                    .andExpect(status().isForbidden());
            mockMvc.perform(put("/api/v1/expenses/e1").with(user("u").roles(role)).with(csrf())
                            .contentType(MediaType.APPLICATION_JSON).content(validExpenseJson()))
                    .andExpect(status().isForbidden());
            mockMvc.perform(delete("/api/v1/expenses/e1").with(user("u").roles(role)).with(csrf()))
                    .andExpect(status().isForbidden());

            mockMvc.perform(post("/api/v1/expense-categories").with(user("u").roles(role)).with(csrf())
                            .contentType(MediaType.APPLICATION_JSON).content(validCategoryJson()))
                    .andExpect(status().isForbidden());
            mockMvc.perform(put("/api/v1/expense-categories/c1").with(user("u").roles(role)).with(csrf())
                            .contentType(MediaType.APPLICATION_JSON).content(validCategoryJson()))
                    .andExpect(status().isForbidden());
            mockMvc.perform(delete("/api/v1/expense-categories/c1").with(user("u").roles(role)).with(csrf()))
                    .andExpect(status().isForbidden());
        }
    }

    @Test
    void adminCanMutateFinancialData() throws Exception {
        Expense expense = new Expense();
        expense.setId("e1");
        expense.setPropertyId("room-1");
        expense.setExpenseDate(LocalDate.of(2026, 1, 15));
        expense.setAmount(new BigDecimal("12.50"));
        when(expenseService.create(any(ExpenseRequest.class))).thenReturn(expense);
        when(expenseService.update(eq("e1"), any(ExpenseRequest.class))).thenReturn(expense);

        ExpenseCategory category = new ExpenseCategory();
        category.setId("c1");
        category.setName("Cleaning");
        category.setType("OTHER");
        category.setActive(true);
        when(expenseCategoryService.create(any(ExpenseCategoryRequest.class))).thenReturn(category);
        when(expenseCategoryService.update(eq("c1"), any(ExpenseCategoryRequest.class))).thenReturn(category);

        mockMvc.perform(post("/api/v1/expenses").with(user("admin").roles("ADMIN")).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(validExpenseJson()))
                .andExpect(status().isCreated());
        mockMvc.perform(put("/api/v1/expenses/e1").with(user("admin").roles("ADMIN")).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(validExpenseJson()))
                .andExpect(status().isOk());
        mockMvc.perform(delete("/api/v1/expenses/e1").with(user("admin").roles("ADMIN")).with(csrf()))
                .andExpect(status().isNoContent());

        mockMvc.perform(post("/api/v1/expense-categories").with(user("admin").roles("ADMIN")).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(validCategoryJson()))
                .andExpect(status().isCreated());
        mockMvc.perform(put("/api/v1/expense-categories/c1").with(user("admin").roles("ADMIN")).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(validCategoryJson()))
                .andExpect(status().isOk());
        mockMvc.perform(delete("/api/v1/expense-categories/c1").with(user("admin").roles("ADMIN")).with(csrf()))
                .andExpect(status().isNoContent());
    }

    @Test
    void malformedMonthReturnsBadRequestInsteadOfServerError() throws Exception {
        mockMvc.perform(get("/api/v1/financial-reports/str-declarations?month=abc")
                        .with(user("admin").roles("ADMIN")))
              .andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/v1/financial-reports/climate-fee?month=2026-13")
                        .with(user("admin").roles("ADMIN")))
              .andExpect(status().isBadRequest());
    }

    @Test
    void malformedProfitDateReturnsBadRequest() throws Exception {
        mockMvc.perform(get("/api/v1/financial-reports/profit?from=abc&to=2026-12-31")
                        .with(user("admin").roles("ADMIN")))
              .andExpect(status().isBadRequest());
    }

    private void stubReports() {
        when(expenseService.getAll()).thenReturn(List.of());
        when(expenseCategoryService.getAll()).thenReturn(List.of());
        when(expenseCategoryRepository.findAllByOrderByDisplayOrderAscNameAsc()).thenReturn(List.of());
        when(bookingRepository.findAllByOrderByStartDateAsc()).thenReturn(List.of());
        when(roomRepository.findAllOrderedForDisplay()).thenReturn(List.of());
        when(expenseRepository.findByExpenseDateBetweenOrderByExpenseDateDesc(any(LocalDate.class), any(LocalDate.class)))
              .thenReturn(List.of());
    }

    private static String validExpenseJson() {
        return "{\"propertyId\":\"room-1\",\"expenseDate\":\"2026-01-15\",\"amount\":12.50}";
    }

    private static String validCategoryJson() {
        return "{\"name\":\"Cleaning\",\"type\":\"OTHER\",\"active\":true}";
    }
}
