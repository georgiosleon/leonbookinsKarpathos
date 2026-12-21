package com.leonsoft.config;

import com.leonsoft.services.AutofillRuleService;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

@Component
public class AutofillRuleSeeder implements ApplicationRunner {
    private final AutofillRuleService service;

    public AutofillRuleSeeder(AutofillRuleService service) {
        this.service = service;
    }

    @Override
    public void run(ApplicationArguments args) {
        service.ensureDefaults();
    }
}
