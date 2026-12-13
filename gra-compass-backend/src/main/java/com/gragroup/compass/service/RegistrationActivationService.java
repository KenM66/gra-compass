package com.gragroup.compass.service;

import com.gragroup.compass.model.Registration;

import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;

import java.util.NoSuchElementException;

@Service
public class RegistrationActivationService {

    private final MongoTemplate mongoTemplate;

    public RegistrationActivationService(MongoTemplate mongoTemplate) {
        this.mongoTemplate = mongoTemplate;
    }

    public Registration deactivateTraveler(
            String tripId, int travelerNumber) {

        Query query = registrationQuery(tripId, travelerNumber);

        query.addCriteria(Criteria.where("isActive").ne(false));
        query.addCriteria(Criteria.where("bringingGuest").ne(true));
        query.addCriteria(Criteria.where("guest").is(null));

        query.addCriteria(new Criteria().orOperator(
                Criteria.where("activities").is(null),
                Criteria.where("activities").size(0)));

        Registration result = mongoTemplate.findAndModify(
                query,
                new Update().set("isActive", false),
                FindAndModifyOptions.options().returnNew(true),
                Registration.class);

        if (result != null) {
            return result;
        }

        Registration existing = findRegistration(
                tripId, travelerNumber);

        if (!existing.isActive()) {
            return existing;
        }

        if (existing.isBringingGuest()
                || existing.getGuest() != null) {
            throw new IllegalStateException(
                    "Remove the guest before deactivating the traveler.");
        }

        if (existing.getActivities() != null
                && !existing.getActivities().isEmpty()) {
            throw new IllegalStateException(
                    "Cancel all activity reservations before "
                            + "deactivating the traveler.");
        }

        throw new IllegalStateException(
                "Registration changed during deactivation. Please retry.");
    }

    public Registration reactivateTraveler(
            String tripId, int travelerNumber) {

        Registration result = mongoTemplate.findAndModify(
                registrationQuery(tripId, travelerNumber),
                new Update().set("isActive", true),
                FindAndModifyOptions.options().returnNew(true),
                Registration.class);

        if (result == null) {
            throw new NoSuchElementException("Registration not found");
        }

        return result;
    }

    private Query registrationQuery(
            String tripId, int travelerNumber) {

        return new Query(
                Criteria.where("tripId").is(tripId)
                        .and("travelerNumber").is(travelerNumber));
    }

    private Registration findRegistration(
            String tripId, int travelerNumber) {

        Registration registration = mongoTemplate.findOne(
                registrationQuery(tripId, travelerNumber),
                Registration.class);

        if (registration == null) {
            throw new NoSuchElementException("Registration not found");
        }

        return registration;
    }
}