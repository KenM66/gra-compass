package com.gragroup.compass.service;

import com.gragroup.compass.dto.CreateTripRequest;
import com.gragroup.compass.dto.UpdateTripRequest;
import com.gragroup.compass.model.Trip;
import com.gragroup.compass.repository.TripRepository;
import com.gragroup.compass.storage.TripImageStorage;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.util.List;
import java.util.Optional;

@Service
public class TripService {

    private static final Logger logger = LoggerFactory.getLogger(TripService.class);

    private final TripRepository tripRepository;
    private final MongoTemplate mongoTemplate;
    private final TripImageStorage tripImageStorage;

    public TripService(
            TripRepository tripRepository,
            MongoTemplate mongoTemplate,
            TripImageStorage tripImageStorage) {

        this.tripRepository = tripRepository;
        this.mongoTemplate = mongoTemplate;
        this.tripImageStorage = tripImageStorage;
    }

    public List<Trip> getAllTrips() {
        return tripRepository.findAll();
    }

    public Optional<Trip> getTripById(String id) {
        return tripRepository.findById(id);
    }

    public Trip createTrip(CreateTripRequest request) {
        Trip trip = new Trip();

        trip.setName(request.getName());
        trip.setDestination(request.getDestination());
        trip.setStartDate(request.getStartDate());
        trip.setEndDate(request.getEndDate());
        trip.setRegistrationCapacity(request.getRegistrationCapacity());
        trip.setTravelerCapacity(request.getTravelerCapacity());
        trip.setRegistrationCloseDate(request.getRegistrationCloseDate());

        trip.setRegistrationsPaused(false);

        return tripRepository.save(trip);
    }

    public Trip updateTrip(Trip trip, UpdateTripRequest request) {

        Update update = new Update()
                .set("name", request.getName())
                .set("destination", request.getDestination())
                .set("startDate", request.getStartDate())
                .set("endDate", request.getEndDate())
                .set("registrationCapacity",
                        request.getRegistrationCapacity())
                .set("travelerCapacity",
                        request.getTravelerCapacity())
                .set("registrationCloseDate",
                        request.getRegistrationCloseDate());

        return updateTripFields(trip.getId(), update);
    }

    public Trip pauseRegistrations(Trip trip) {
        return updateTripFields(
                trip.getId(),
                new Update().set("registrationsPaused", true));
    }

    public Trip resumeRegistrations(Trip trip) {
        return updateTripFields(
                trip.getId(),
                new Update().set("registrationsPaused", false));
    }

    public boolean deleteTrip(String id) {

        Trip deletedTrip = mongoTemplate.findAndRemove(
                Query.query(Criteria.where("id").is(id)),
                Trip.class);

        if (deletedTrip == null) {
            return false;
        }

        deleteImageQuietly(deletedTrip.getImageKey());

        return true;
    }

    private Trip updateTripFields(String id, Update update) {

        return mongoTemplate.findAndModify(
                Query.query(Criteria.where("id").is(id)),
                update,
                FindAndModifyOptions.options().returnNew(true),
                Trip.class);
    }

    private void deleteImageQuietly(String imageKey) {

        if (imageKey == null) {
            return;
        }

        try {
            tripImageStorage.delete(imageKey);
        } catch (IOException | RuntimeException exception) {
            logger.warn(
                    "Unable to delete trip image {}",
                    imageKey,
                    exception);
        }
    }
}