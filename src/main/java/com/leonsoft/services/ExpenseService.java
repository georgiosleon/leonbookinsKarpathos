package com.leonsoft.services;

import com.leonsoft.api.ExpenseRequest;
import com.leonsoft.models.FinancialLine;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

@Service
public class ExpenseService {
    private static final Logger log = LoggerFactory.getLogger(ExpenseService.class);
    private final FinancialLedgerService ledger;
    private final CurrentUserProvider currentUserProvider;

    public ExpenseService(FinancialLedgerService ledger, CurrentUserProvider currentUserProvider) {
        this.ledger = ledger;
        this.currentUserProvider = currentUserProvider;
    }

    private String currentUsername() {
        return currentUserProvider.getCurrentUser().map(u -> u.getUsername()).orElse("unknown");
    }

    public List<FinancialLine> getAll() { return ledger.allExpenses(); }

    public FinancialLine create(ExpenseRequest request) {
        long started = System.nanoTime();
        FinancialLine saved = ledger.createExpense(request);
        log.info("action=expense_create status=success user={} expenseId={} assetId={} amount={} durationMs={}",
                currentUsername(), saved.getId(), saved.getAssetId(), saved.getAmount(), (System.nanoTime() - started) / 1_000_000);
        return saved;
    }

    public FinancialLine update(String id, ExpenseRequest request) {
        long started = System.nanoTime();
        FinancialLine saved = ledger.updateExpense(id, request);
        log.info("action=expense_update status=success user={} expenseId={} assetId={} amount={} durationMs={}",
                currentUsername(), saved.getId(), saved.getAssetId(), saved.getAmount(), (System.nanoTime() - started) / 1_000_000);
        return saved;
    }

    public void delete(String id) {
        long started = System.nanoTime();
        ledger.deleteExpense(id);
        log.info("action=expense_delete status=success user={} expenseId={} durationMs={}", currentUsername(), id, (System.nanoTime() - started) / 1_000_000);
    }
}
