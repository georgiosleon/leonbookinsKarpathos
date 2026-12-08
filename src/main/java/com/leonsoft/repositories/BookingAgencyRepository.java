package com.leonsoft.repositories;

import com.leonsoft.models.BookingAgency;
import java.util.List;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.CrudRepository;

public interface BookingAgencyRepository extends CrudRepository<BookingAgency, String> {

    @Query("select a from BookingAgency a order by "
            + "case when a.displayOrder is null then 1 else 0 end asc, "
            + "a.displayOrder asc, lower(a.name) asc")
    List<BookingAgency> findAllOrderedForDisplay();

    boolean existsByNameIgnoreCase(String name);

    boolean existsByNameIgnoreCaseAndIdNot(String name, String id);
}
