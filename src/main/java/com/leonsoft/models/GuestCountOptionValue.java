package com.leonsoft.models;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "guest_count_options")
@Getter
@Setter
@NoArgsConstructor
public class GuestCountOptionValue {
    @Id
    @Column(name = "value")
    private Integer value;

    @Column(name = "label", nullable = false)
    private String label;

    @Column(name = "emoji")
    private String emoji;

    @Column(name = "active", nullable = false)
    private boolean active = true;

    @Column(name = "display_order")
    private Integer displayOrder;

    public GuestCountOptionValue(Integer value, String label, String emoji, boolean active, Integer displayOrder) {
        this.value = value; this.label = label; this.emoji = emoji; this.active = active; this.displayOrder = displayOrder;
    }

    public GuestCountOptionValue(Integer value, String label, String emoji) {
        this(value, label, emoji, true, value);
    }

    public int value() { return value == null ? 0 : value; }
    public String label() { return label; }
    public String emoji() { return emoji; }
}
