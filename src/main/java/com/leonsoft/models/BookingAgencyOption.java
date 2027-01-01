package com.leonsoft.models;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "booking_agencies")
@Getter
@Setter
@NoArgsConstructor
public class BookingAgencyOption {
    @Id
    @Column(name = "id")
    private String id;

    @Column(name = "name", nullable = false)
    private String name;

    @Column(name = "emoji")
    private String emoji;

    @Column(name = "active", nullable = false)
    private boolean active = true;

    @Column(name = "display_order")
    private Integer displayOrder;

    public BookingAgencyOption(String id, String name, String emoji, boolean active, Integer displayOrder) {
        this.id = id; this.name = name; this.emoji = emoji; this.active = active; this.displayOrder = displayOrder;
    }

    public BookingAgencyOption(String id, String name, boolean active, int displayOrder) {
        this(id, name, null, active, displayOrder);
    }

    // compatibility accessors (former record-style)
    public String id() { return id; }
    public String name() { return name; }
    public boolean active() { return active; }
    public int displayOrder() { return displayOrder == null ? 0 : displayOrder; }
}
