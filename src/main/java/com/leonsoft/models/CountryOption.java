package com.leonsoft.models;
import jakarta.persistence.*;
import lombok.*;
@Entity @Table(name="country_options") @Getter @Setter @NoArgsConstructor
public class CountryOption {
    @Id @Column(name="id") private String id;
    @Column(name="label", nullable=false) private String label;
    @Column(name="active", nullable=false) private boolean active = true;
    @Column(name="display_order") private Integer displayOrder;
    public CountryOption(String id, String label, boolean active, Integer displayOrder){ this.id=id; this.label=label; this.active=active; this.displayOrder=displayOrder; }
}
