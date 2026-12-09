package com.leonsoft.api;

import com.leonsoft.services.RoomService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/rooms")
public class RoomController {

    private final RoomService resourceService;

    public RoomController(RoomService resourceService) {
        this.resourceService = resourceService;
    }

    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    List<RoomResponse> getAll() {
        return resourceService.getAll().stream().map(RoomResponse::from).toList();
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    RoomResponse create(@Valid @RequestBody RoomRequest request) {
        return RoomResponse.from(resourceService.create(request));
    }

    @PutMapping(path = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    RoomResponse update(@PathVariable String id, @Valid @RequestBody RoomUpdateRequest request) {
        return RoomResponse.from(resourceService.update(id, request));
    }

    @PutMapping(path = "/{id}/housekeeping", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    RoomResponse updateHousekeeping(@PathVariable String id, @Valid @RequestBody RoomHousekeepingRequest request) {
        return RoomResponse.from(resourceService.updateHousekeeping(id, request.housekeepingStatus()));
    }

    @DeleteMapping(path = "/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable String id) {
        resourceService.delete(id);
    }
}
