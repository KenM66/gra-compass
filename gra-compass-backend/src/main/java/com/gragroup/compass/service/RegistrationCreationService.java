package com.gragroup.compass.service;

import com.gragroup.compass.model.Address;
import com.gragroup.compass.model.EmergencyContact;
import com.gragroup.compass.model.Registration;
import com.gragroup.compass.repository.RegistrationRepository;
import com.gragroup.compass.repository.TripRepository;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.NoSuchElementException;

@Service
public class RegistrationCreationService {

    private static final int FIRST_TRAVELER_NUMBER = 1001;
    private static final int MAX_ATTEMPTS = 5;

    private final RegistrationRepository registrationRepository;
    private final TripRepository tripRepository;

    public RegistrationCreationService(
            RegistrationRepository registrationRepository,
            TripRepository tripRepository) {

        this.registrationRepository = registrationRepository;
        this.tripRepository = tripRepository;
    }

    public Registration createManualRegistration(String tripId) {

        if (!tripRepository.existsById(tripId)) {
            throw new NoSuchElementException("Trip not found.");
        }

        for (int attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {

            int travelerNumber = getNextTravelerNumber(tripId);

            Registration registration = buildDefaultRegistration(tripId, travelerNumber);

            try {
                return registrationRepository.insert(registration);

            } catch (DuplicateKeyException exception) {

                if (attempt == MAX_ATTEMPTS - 1) {
                    throw new IllegalStateException(
                            "Unable to assign a unique traveler number. Please retry.",
                            exception);
                }
            }
        }

        throw new IllegalStateException(
                "Unable to create registration.");
    }

    private int getNextTravelerNumber(String tripId) {

        return registrationRepository
                .findFirstByTripIdOrderByTravelerNumberDesc(tripId)
                .map(registration -> Math.max(
                        FIRST_TRAVELER_NUMBER,
                        Math.incrementExact(
                                registration.getTravelerNumber())))
                .orElse(FIRST_TRAVELER_NUMBER);
    }

    private Registration buildDefaultRegistration(
            String tripId,
            int travelerNumber) {

        Address address = new Address();

        address.setStreet("000 No Street");
        address.setCity("Cleveland");
        address.setState("Ohio");
        address.setZipCode("44102");

        EmergencyContact emergencyContact = new EmergencyContact();

        emergencyContact.setName("");
        emergencyContact.setRelationship("");
        emergencyContact.setPhone("");

        Registration registration = new Registration();

        registration.setTripId(tripId);
        registration.setTravelerNumber(travelerNumber);
        registration.setActive(true);

        registration.setFirstName("Add");
        registration.setLastName("Info");
        registration.setPreferredName("");
        registration.setEmail("addinfo@newtraveler.com");
        registration.setPhone("555-555-5555");
        registration.setDateOfBirth(LocalDate.of(1999, 9, 9));

        registration.setAddress(address);

        registration.setTsaPrecheck(false);
        registration.setPassportNumber("");
        registration.setPassportIssueDate(null);
        registration.setPassportExpiration(null);
        registration.setAirport("");
        registration.setSex("");

        registration.setBringingGuest(false);
        registration.setGuest(null);

        registration.setEmergencyContact(emergencyContact);

        registration.setAccessibility("");
        registration.setDietaryRequirements("");

        registration.setActivities(new ArrayList<>());
        registration.setRole("");
        registration.setCustomFieldAnswers(new ArrayList<>());

        return registration;
    }
}