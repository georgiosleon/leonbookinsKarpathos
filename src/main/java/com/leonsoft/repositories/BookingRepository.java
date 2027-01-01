package com.leonsoft.repositories;

import com.leonsoft.models.Booking;
import com.leonsoft.models.BookingStatus;
import java.util.Collection;
import java.util.List;
import org.springframework.data.repository.CrudRepository;

public interface BookingRepository extends CrudRepository<Booking, String> {

    List<Booking> findAllByOrderByStartDateAsc();

    List<Booking> findByAssetIdAndStatusIn(String assetId, Collection<BookingStatus> statuses);

    boolean existsByAssetId(String assetId);

    boolean existsByCustomerTypeId(String customerTypeId);

    boolean existsByAgency(String agency);

    boolean existsByNumOfGuests(Integer numOfGuests);
}
