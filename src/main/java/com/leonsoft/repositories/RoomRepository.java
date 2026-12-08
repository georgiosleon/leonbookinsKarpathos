package com.leonsoft.repositories;

import com.leonsoft.models.Room;
import java.util.List;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.CrudRepository;

public interface RoomRepository extends CrudRepository<Room, String> {

    @Query("select r from Room r order by r.type asc, "
            + "case when r.displayOrder is null then 1 else 0 end asc, "
            + "r.displayOrder asc, lower(r.name) asc")
    List<Room> findAllOrderedForDisplay();

    boolean existsByTypeAndNameIgnoreCase(String type, String name);

    boolean existsByTypeAndNameIgnoreCaseAndIdNot(String type, String name, String id);
}
