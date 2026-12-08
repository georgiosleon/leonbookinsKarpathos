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
public class CustomerType {

    @Id
    @Column(name = "id")
    private String id;

    @Column(name = "name", nullable = false)
    private String name;

    @Column(name = "active", nullable = false)
    private boolean active;

    @Column(name = "display_order")
    private Integer displayOrder;

    public CustomerType(String id, String name) {
        this.id = id;
        this.name = name;
        this.active = true;
    }
}
