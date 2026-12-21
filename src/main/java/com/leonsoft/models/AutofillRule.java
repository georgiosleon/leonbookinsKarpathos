package com.leonsoft.models;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "autofill_rules")
@Getter
@Setter
@NoArgsConstructor
public class AutofillRule {
    @Id
    @Column(name = "id")
    private String id;

    @Column(name = "name", nullable = false)
    private String name;

    @Column(name = "enabled", nullable = false)
    private boolean enabled = true;

    @Column(name = "priority")
    private Integer priority = 100;

    @Column(name = "source_hint")
    private String sourceHint;

    @Column(name = "name_pattern", length = 2000)
    private String namePattern;
    @Column(name = "check_in_pattern", length = 2000)
    private String checkInPattern;
    @Column(name = "check_out_pattern", length = 2000)
    private String checkOutPattern;
    @Column(name = "guests_pattern", length = 2000)
    private String guestsPattern;
    @Column(name = "confirmation_pattern", length = 2000)
    private String confirmationPattern;
    @Column(name = "total_pattern", length = 2000)
    private String totalPattern;
    @Column(name = "email_pattern", length = 2000)
    private String emailPattern;

    @Column(name = "notes", length = 2000)
    private String notes;
}
