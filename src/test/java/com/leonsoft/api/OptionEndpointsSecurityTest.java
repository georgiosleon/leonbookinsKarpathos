package com.leonsoft.api;

import com.leonsoft.config.LoginRateLimiter;
import com.leonsoft.config.SecurityConfig;
import com.leonsoft.repositories.UserRepository;
import com.leonsoft.services.BookingAgencyService;
import com.leonsoft.services.CustomerTypeService;
import com.leonsoft.services.GuestCountOptionService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {
        CustomerTypeController.class,
        BookingAgencyController.class,
        GuestCountOptionController.class
})
@Import({SecurityConfig.class, LoginRateLimiter.class})
class OptionEndpointsSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private CustomerTypeService customerTypeService;
    @MockitoBean
    private BookingAgencyService bookingAgencyService;
    @MockitoBean
    private GuestCountOptionService guestCountOptionService;
    @MockitoBean
    private UserRepository userRepository;

    @Test
    void optionReadsRequireAuthentication() throws Exception {
        mockMvc.perform(get("/api/v1/customer-types")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/booking-agencies")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/guest-count-options")).andExpect(status().isUnauthorized());
    }

    @Test
    void optionReadsAllowedForAuthenticatedRoles() throws Exception {
        when(customerTypeService.getAll()).thenReturn(List.of());
        when(bookingAgencyService.getAll()).thenReturn(List.of());
        when(guestCountOptionService.getAll()).thenReturn(List.of());

        mockMvc.perform(get("/api/v1/customer-types").with(user("guest").roles("GUEST")))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/booking-agencies").with(user("operator").roles("OPERATOR")))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/guest-count-options").with(user("admin").roles("ADMIN")))
                .andExpect(status().isOk());
    }

    @Test
    void optionMutationsAreAdminOnly() throws Exception {
        mockMvc.perform(post("/api/v1/customer-types").with(user("operator").roles("OPERATOR")).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"VIP\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(put("/api/v1/booking-agencies/a1").with(user("guest").roles("GUEST")).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"X\",\"active\":true}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/v1/guest-count-options/g1").with(user("operator").roles("OPERATOR")).with(csrf()))
                .andExpect(status().isForbidden());
    }
}
