package com.leonsoft.repositories;

import com.leonsoft.models.CustomerType;
import java.util.List;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.CrudRepository;

public interface CustomerTypeRepository extends CrudRepository<CustomerType, String> {

    @Query("select c from CustomerType c order by "
            + "case when c.displayOrder is null then 1 else 0 end asc, "
            + "c.displayOrder asc, lower(c.name) asc")
    List<CustomerType> findAllOrderedForDisplay();

    boolean existsByNameIgnoreCase(String name);

    boolean existsByNameIgnoreCaseAndIdNot(String name, String id);
}
