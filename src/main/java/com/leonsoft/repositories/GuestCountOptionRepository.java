package com.leonsoft.repositories;

import com.leonsoft.models.GuestCountOption;
import java.util.List;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.CrudRepository;

public interface GuestCountOptionRepository extends CrudRepository<GuestCountOption, String> {

    @Query("select g from GuestCountOption g order by "
            + "case when g.displayOrder is null then 1 else 0 end asc, "
            + "g.displayOrder asc, g.value asc")
    List<GuestCountOption> findAllOrderedForDisplay();

    boolean existsByValue(Integer value);

    boolean existsByValueAndIdNot(Integer value, String id);
}
