package com.leonsoft.services;

import static org.junit.jupiter.api.Assertions.assertEquals;

import com.leonsoft.models.Room;
import com.leonsoft.repositories.RoomRepository;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

@SpringBootTest
class RoomHousekeepingStatusTest {

    @TempDir
    static Path temporaryDirectory;

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        Path database = temporaryDirectory.resolve("housekeeping-test.db");
        registry.add("spring.datasource.url", () -> "jdbc:sqlite:" + database.toAbsolutePath());
        registry.add("APP_DB_URL", () -> "jdbc:sqlite:" + database.toAbsolutePath());
        registry.add("url", () -> "jdbc:sqlite:" + database.toAbsolutePath());
    }

    @Autowired
    private RoomService roomService;

    @Autowired
    private RoomRepository roomRepository;

    @Test
    void updatesAndPersistsEachHousekeepingStatus() {
        Room room = new Room("room-hk-1", "rooms", "APT HK");
        room.setHousekeepingStatus("CLEAN");
        roomRepository.save(room);

        roomService.updateHousekeeping("room-hk-1", "DIRTY");
        assertEquals("DIRTY", roomRepository.findById("room-hk-1").orElseThrow().getHousekeepingStatus());

        // Legacy INSPECTED is normalized to CLEAN.
        roomService.updateHousekeeping("room-hk-1", "INSPECTED");
        assertEquals("CLEAN", roomRepository.findById("room-hk-1").orElseThrow().getHousekeepingStatus());

        roomService.updateHousekeeping("room-hk-1", "CLEAN");
        assertEquals("CLEAN", roomRepository.findById("room-hk-1").orElseThrow().getHousekeepingStatus());
    }
}
