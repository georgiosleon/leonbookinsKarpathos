package com.leonsoft.models;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "customer_types")
@Getter
@Setter
@NoArgsConstructor
public class CustomerTypeOption {
    @Id
    @Column(name = "id")
    private String id;

    @Column(name = "label", nullable = false)
    private String label;

    @Column(name = "emoji")
    private String emoji;

    @Column(name = "active", nullable = false)
    private boolean active = true;

    @Column(name = "display_order")
    private Integer displayOrder;

    public CustomerTypeOption(String id, String label, String emoji, boolean active, Integer displayOrder) {
        this.id = id; this.label = label; this.emoji = emoji; this.active = active; this.displayOrder = displayOrder;
    }

    public String id() { return id; }
    public String label() { return label; }
    public String emoji() { return emoji; }
}
