package com.gragroup.compass.service;

import com.gragroup.compass.model.Registration;
import com.gragroup.compass.model.Trip;
import com.gragroup.compass.model.customfield.CustomField;
import com.gragroup.compass.model.customfield.CustomFieldAnswer;
import com.gragroup.compass.repository.RegistrationRepository;
import com.gragroup.compass.repository.TripRepository;

import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Set;

@Service
public class CustomFieldAnswerService {

    private final TripRepository tripRepository;
    private final RegistrationRepository registrationRepository;
    private final MongoTemplate mongoTemplate;
    private final CustomFieldAnswerValidator answerValidator;

    public CustomFieldAnswerService(
            TripRepository tripRepository,
            RegistrationRepository registrationRepository,
            MongoTemplate mongoTemplate,
            CustomFieldAnswerValidator answerValidator) {

        this.tripRepository = tripRepository;
        this.registrationRepository = registrationRepository;
        this.mongoTemplate = mongoTemplate;
        this.answerValidator = answerValidator;
    }

    @Transactional
    public Registration saveTravelerAnswers(
            String tripId,
            int travelerNumber,
            List<CustomFieldAnswer> answers) {

        return saveAnswers(
                tripId,
                travelerNumber,
                answers,
                false);
    }

    @Transactional
    public Registration saveGuestAnswers(
            String tripId,
            int travelerNumber,
            List<CustomFieldAnswer> answers) {

        return saveAnswers(
                tripId,
                travelerNumber,
                answers,
                true);
    }

    private Registration saveAnswers(
            String tripId,
            int travelerNumber,
            List<CustomFieldAnswer> answers,
            boolean guest) {

        Trip trip = tripRepository.findById(tripId)
                .orElseThrow(() -> new NoSuchElementException("Trip not found."));

        Registration registration = registrationRepository
                .findByTripIdAndTravelerNumber(
                        tripId,
                        travelerNumber)
                .orElseThrow(() -> new NoSuchElementException(
                        "Registration not found."));

        if (guest && (!registration.isBringingGuest()
                || registration.getGuest() == null)) {

            throw new IllegalStateException(
                    "Registration does not have a guest.");
        }

        List<CustomFieldAnswer> validatedAnswers = validateAnswers(trip, answers, guest);

        coordinateTripUpdate(tripId);

        return persistAnswers(
                registration,
                validatedAnswers,
                guest);
    }

    private List<CustomFieldAnswer> validateAnswers(
            Trip trip,
            List<CustomFieldAnswer> answers,
            boolean guest) {

        if (answers == null) {

            throw new IllegalArgumentException(
                    "Custom field answer list is required.");
        }

        Map<String, CustomField> fields = new HashMap<>();

        if (trip.getCustomFields() != null) {

            for (CustomField field : trip.getCustomFields()) {

                fields.put(field.getId(), field);
            }
        }

        Set<String> answeredFieldIds = new HashSet<>();

        List<CustomFieldAnswer> validatedAnswers = new ArrayList<>();

        for (CustomFieldAnswer answer : answers) {

            if (answer == null
                    || answer.getCustomFieldId() == null) {

                throw new IllegalArgumentException(
                        "Custom field answer ID is required.");
            }

            String fieldId = answer.getCustomFieldId();

            if (!answeredFieldIds.add(fieldId)) {

                throw new IllegalArgumentException(
                        "Duplicate custom field answers "
                                + "are not allowed.");
            }

            CustomField field = fields.get(fieldId);

            if (field == null) {

                throw new IllegalArgumentException(
                        "Custom field does not exist.");
            }

            answerValidator.validate(
                    field,
                    answer,
                    guest);

            if (!answer.getAnswers().isEmpty()) {

                validatedAnswers.add(answer);
            }
        }

        return validatedAnswers;
    }

    private void coordinateTripUpdate(String tripId) {

        Query query = Query.query(
                Criteria.where("id").is(tripId));

        Update update = new Update()
                .inc("customFieldsRevision", 1L);

        var result = mongoTemplate.updateFirst(
                query,
                update,
                Trip.class);

        if (result.getMatchedCount() == 0) {

            throw new NoSuchElementException(
                    "Trip not found.");
        }
    }

    private Registration persistAnswers(
            Registration registration,
            List<CustomFieldAnswer> answers,
            boolean guest) {

        Query query = Query.query(
                Criteria.where("id")
                        .is(registration.getId()));

        if (guest) {

            query.addCriteria(
                    Criteria.where("bringingGuest").is(true));

            query.addCriteria(
                    Criteria.where("guest").ne(null));
        }

        String property = guest
                ? "guest.customFieldAnswers"
                : "customFieldAnswers";

        Update update = new Update()
                .set(property, answers);

        Registration updatedRegistration = mongoTemplate.findAndModify(
                query,
                update,
                FindAndModifyOptions.options()
                        .returnNew(true),
                Registration.class);

        if (updatedRegistration == null) {

            throw new IllegalStateException(
                    "Registration changed concurrently. "
                            + "Please retry.");
        }

        return updatedRegistration;
    }
}