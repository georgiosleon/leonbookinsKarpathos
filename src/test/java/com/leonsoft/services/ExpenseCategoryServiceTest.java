package com.leonsoft.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.leonsoft.api.ExpenseCategoryRequest;
import com.leonsoft.models.ExpenseCategory;
import com.leonsoft.repositories.ExpenseCategoryRepository;
import com.leonsoft.repositories.ExpenseRepository;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@ExtendWith(MockitoExtension.class)
class ExpenseCategoryServiceTest {

    @Mock
    private ExpenseCategoryRepository repo;
    @Mock
    private ExpenseRepository expenseRepository;
    @InjectMocks
    private ExpenseCategoryService service;

    @Test
    void createTrimsNameAndAppliesDefaults() {
        when(repo.existsByNameIgnoreCase("Cleaning")).thenReturn(false);
        when(repo.save(any(ExpenseCategory.class))).thenAnswer(invocation -> invocation.getArgument(0));

        ExpenseCategory saved = service.create(new ExpenseCategoryRequest("  Cleaning  ", null, null, 7));

        assertEquals("Cleaning", saved.getName());
        assertEquals("OTHER", saved.getType());
        assertTrue(saved.isActive());
        assertEquals(7, saved.getDisplayOrder());
        assertTrue(saved.getId() != null && !saved.getId().isBlank());
    }

    @Test
    void createRejectsDuplicateName() {
        when(repo.existsByNameIgnoreCase("Cleaning")).thenReturn(true);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.create(new ExpenseCategoryRequest("Cleaning", "UTILITY", true, 1)));

        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
    }

    @Test
    void updateRejectsMissingCategory() {
        when(repo.findById("missing")).thenReturn(Optional.empty());

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.update("missing", new ExpenseCategoryRequest("Cleaning", "UTILITY", true, 1)));

        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }

    @Test
    void updateRejectsDuplicateNameUsedByAnotherCategory() {
        ExpenseCategory existing = new ExpenseCategory();
        existing.setId("cat-1");
        existing.setName("Old");
        when(repo.findById("cat-1")).thenReturn(Optional.of(existing));
        when(repo.existsByNameIgnoreCaseAndIdNot("Cleaning", "cat-1")).thenReturn(true);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.update("cat-1", new ExpenseCategoryRequest("Cleaning", "UTILITY", true, 1)));

        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
    }

    @Test
    void updateAppliesTrimmedValues() {
        ExpenseCategory existing = new ExpenseCategory();
        existing.setId("cat-1");
        existing.setName("Old");
        existing.setType("OTHER");
        existing.setActive(true);
        when(repo.findById("cat-1")).thenReturn(Optional.of(existing));
        when(repo.existsByNameIgnoreCaseAndIdNot("Cleaning", "cat-1")).thenReturn(false);
        when(repo.save(any(ExpenseCategory.class))).thenAnswer(invocation -> invocation.getArgument(0));

        ExpenseCategory saved = service.update("cat-1", new ExpenseCategoryRequest(" Cleaning ", "  MAINTENANCE  ", false, 3));

        assertEquals("Cleaning", saved.getName());
        assertEquals("MAINTENANCE", saved.getType());
        assertEquals(false, saved.isActive());
        assertEquals(3, saved.getDisplayOrder());
    }

    @Test
    void deleteRejectsMissingCategory() {
        when(repo.existsById("missing")).thenReturn(false);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () -> service.delete("missing"));

        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }

    @Test
    void deleteRejectsCategoryUsedByExpenses() {
        when(repo.existsById("cat-1")).thenReturn(true);
        when(expenseRepository.existsByCategoryId("cat-1")).thenReturn(true);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () -> service.delete("cat-1"));

        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
    }

    @Test
    void deleteRemovesUnusedCategory() {
        when(repo.existsById("cat-1")).thenReturn(true);
        when(expenseRepository.existsByCategoryId("cat-1")).thenReturn(false);

        service.delete("cat-1");

        verify(repo).deleteById("cat-1");
    }
}
