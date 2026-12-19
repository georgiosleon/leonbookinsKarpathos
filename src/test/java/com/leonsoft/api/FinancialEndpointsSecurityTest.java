package com.leonsoft.api;

import com.leonsoft.config.LoginRateLimiter;
import com.leonsoft.config.SecurityConfig;
import com.leonsoft.repositories.BookingRepository;
import com.leonsoft.repositories.ExpenseRepository;
import com.leonsoft.repositories.RoomRepository;
import com.leonsoft.repositories.UserRepository;
import com.leonsoft.services.ClimateFeeRateService;
import com.leonsoft.services.ExpenseCategoryService;
import com.leonsoft.services.ExpenseService;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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

    @Test
    void financialEndpointsRequireAuthentication() throws Exception {
        for (String endpoint : READ_ENDPOINTS) {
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
        }
    }

    @Test
    void adminCanReadFinancialEndpoints() throws Exception {
        when(expenseService.getAll()).thenReturn(List.of());
        when(expenseCategoryService.getAll()).thenReturn(List.of());
        when(bookingRepository.findAllByOrderByStartDateAsc()).thenReturn(List.of());
        when(roomRepository.findAllOrderedForDisplay()).thenReturn(List.of());
        when(expenseRepository.findByExpenseDateBetweenOrderByExpenseDateDesc(any(LocalDate.class), any(LocalDate.class)))
              .thenReturn(List.of());

        for (String endpoint : READ_ENDPOINTS) {
            mockMvc.perform(get(endpoint).with(user("admin").roles("ADMIN")))
                  .andExpect(status().isOk());
        }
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
}
