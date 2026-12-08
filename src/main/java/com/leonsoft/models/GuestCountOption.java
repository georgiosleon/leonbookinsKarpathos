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
public class GuestCountOption {

    @Id
    @Column(name = "id")
    private String id;

    @Column(name = "value", nullable = false)
    private Integer value;

    @Column(name = "label")
    private String label;

    @Column(name = "active", nullable = false)
    private boolean active;

    @Column(name = "display_order")
    private Integer displayOrder;

    public GuestCountOption(String id, Integer value) {
        this.id = id;
        this.value = value;
        this.active = true;
    }

    public GuestCountOption(String id, Integer value, String label) {
        this.id = id;
        this.value = value;
        this.label = label;
        this.active = true;
    }
}
