package com.leonsoft.api;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.when;

import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.springframework.security.web.csrf.CsrfToken;

class LoginPageControllerTest {
    @Test
    void providesCsrfProtectedLoginFormAndEscapesTokenValues() {
        CsrfToken csrfToken = org.mockito.Mockito.mock(CsrfToken.class);
        when(csrfToken.getParameterName()).thenReturn("_csrf");
        when(csrfToken.getToken()).thenReturn("token\"&value");

        String page = new LoginPageController().loginPage(csrfToken);

        assertTrue(Pattern.compile("<form\\b[^>]*\\bid=\"login-form\"[^>]*>").matcher(page).find());
        assertTrue(Pattern.compile("<form\\b[^>]*\\bmethod=\"post\"[^>]*>").matcher(page).find());
        assertTrue(Pattern.compile("<form\\b[^>]*\\baction=\"/login\"[^>]*>").matcher(page).find());
        assertTrue(page.contains("name=\"_csrf\" value=\"token&quot;&amp;value\""));
        assertTrue(page.contains("Invalid username or password."));
        assertTrue(page.contains("You have signed out."));
        assertTrue(page.contains("Sign in"));
        assertTrue(!page.contains("id=\"language\""));
        assertTrue(!page.contains("localStorage.getItem('booking-language')"));
        assertTrue(!page.contains("Λανθασμένο όνομα χρήστη ή κωδικός πρόσβασης."));
    }
}
