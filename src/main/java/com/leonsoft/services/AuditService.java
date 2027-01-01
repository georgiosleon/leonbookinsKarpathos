package com.leonsoft.services;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/** KISS audit trail: writes admin/user actions to a dedicated AUDIT logger (separate log file). */
@Service
public class AuditService {
    private static final Logger AUDIT = LoggerFactory.getLogger("AUDIT");

    public void record(String action, String entityType, String entityId, String details) {
        String user = BookingsUtils.currentUsername();
        Runnable write = () -> AUDIT.info("user={} action={} entityType={} entityId={} details={}",
                safe(user), safe(action), safe(entityType), safe(entityId), safe(details));

        // Record after successful commit when in a transaction; otherwise record immediately.
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    write.run();
                }
            });
        } else {
            write.run();
        }
    }

    private static String safe(String v) {
        if (v == null) return "-";
        return v.replace('\n', ' ').replace('\r', ' ').replace('|', '/');
    }
}
