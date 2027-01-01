package com.leonsoft.models;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Embeddable
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class AssetAttributeOption {
    @Column(name = "option_id")
    private String id;

    @Column(name = "label")
    private String label;

    @Column(name = "display_order")
    private Integer displayOrder;
}
