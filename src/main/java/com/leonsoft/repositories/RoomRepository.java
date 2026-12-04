package com.leonsoft.repositories;

import com.leonsoft.models.Room;
import java.util.List;
import org.springframework.data.repository.CrudRepository;

public interface RoomRepository extends CrudRepository<Room, String> {

    List<Room> findAllByOrderByTypeAscNameAsc();

    boolean existsByTypeAndNameIgnoreCase(String type, String name);

    boolean existsByTypeAndNameIgnoreCaseAndIdNot(String type, String name, String id);
}
