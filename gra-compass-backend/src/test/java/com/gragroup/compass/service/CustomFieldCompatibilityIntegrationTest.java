package com.gragroup.compass.service;

import com.gragroup.compass.dto.UpdateTripRequest;
import com.gragroup.compass.model.Trip;
import com.gragroup.compass.model.Registration;
import com.gragroup.compass.model.Guest;
import com.gragroup.compass.model.customfield.*;
import com.gragroup.compass.repository.TripRepository;
import com.gragroup.compass.repository.RegistrationRepository;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class CustomFieldCompatibilityIntegrationTest {

    @Autowired
    private CustomFieldService customFieldService;

    @Autowired
    private CustomFieldAnswerService customFieldAnswerService;

    @Autowired
    private TripService tripService;

    @Autowired
    private RegistrationService registrationService;

    @Autowired
    private RegistrationCreationService registrationCreationService;

    @Autowired
    private RegistrationActivationService registrationActivationService;

    @Autowired
    private TripRepository tripRepository;

    @Autowired
    private RegistrationRepository registrationRepository;

    private String tripId;
    private String registrationId;
    private String fieldId;

    private static final int TRAVELER_NUMBER = 1001;

    @BeforeEach
    void setUp() {

        tripId = "custom-field-compatibility-test-"
                + UUID.randomUUID();

        registrationId = UUID.randomUUID().toString();

        Trip trip = new Trip();

        trip.setId(tripId);
        trip.setName("Custom Field Compatibility Test");
        trip.setDestination("Test Destination");
        trip.setStartDate(LocalDate.of(2027, 6, 1));
        trip.setEndDate(LocalDate.of(2027, 6, 7));
        trip.setRegistrationCapacity(100);
        trip.setTravelerCapacity(200);
        trip.setRegistrationsPaused(false);

        tripRepository.save(trip);

        Registration registration = new Registration();

        registration.setId(registrationId);
        registration.setTripId(tripId);
        registration.setTravelerNumber(TRAVELER_NUMBER);
        registration.setFirstName("John");
        registration.setLastName("Smith");
        registration.setActive(true);
        registration.setBringingGuest(false);
        registration.setActivities(new ArrayList<>());

        registrationRepository.save(registration);

        TextField field = new TextField();

        field.setQuestion("Additional information?");
        field.setRequired(true);
        field.setScope(CustomFieldScope.BOTH);
        field.setMaxLength(150);

        fieldId = customFieldService
                .createCustomField(tripId, field)
                .getId();
    }

    @AfterEach
    void tearDown() {

        registrationRepository.deleteAll(
                registrationRepository.findByTripId(tripId));

        tripRepository.deleteById(tripId);
    }

    @Test
    void preservesCustomFieldsWhenEditingTrip() {

        Trip staleTrip = reloadTrip();

        saveTravelerAnswer();

        long originalRevision = reloadTrip().getCustomFieldsRevision();

        UpdateTripRequest request = new UpdateTripRequest();

        request.setName("Updated Trip Name");
        request.setDestination("Updated Destination");
        request.setStartDate(LocalDate.of(2027, 7, 1));
        request.setEndDate(LocalDate.of(2027, 7, 7));
        request.setRegistrationCapacity(150);
        request.setTravelerCapacity(300);
        request.setRegistrationCloseDate(
                LocalDate.of(2027, 6, 15));

        tripService.updateTrip(staleTrip, request);

        Trip persisted = reloadTrip();

        assertEquals("Updated Trip Name", persisted.getName());
        assertEquals("Updated Destination", persisted.getDestination());
        assertEquals(150, persisted.getRegistrationCapacity());
        assertEquals(300, persisted.getTravelerCapacity());

        assertCustomFieldPreserved();
        assertTravelerAnswerPreserved();

        assertEquals(
                originalRevision,
                persisted.getCustomFieldsRevision());
    }

    @Test
    void preservesCustomFieldsWhenPausingRegistrations() {

        Trip staleTrip = reloadTrip();

        saveTravelerAnswer();

        long originalRevision = reloadTrip().getCustomFieldsRevision();

        tripService.pauseRegistrations(staleTrip);

        assertTrue(reloadTrip().isRegistrationsPaused());

        assertCustomFieldPreserved();
        assertTravelerAnswerPreserved();

        assertEquals(
                originalRevision,
                reloadTrip().getCustomFieldsRevision());
    }

    @Test
    void preservesCustomFieldsWhenResumingRegistrations() {

        tripService.pauseRegistrations(reloadTrip());

        Trip staleTrip = reloadTrip();

        saveTravelerAnswer();

        long originalRevision = reloadTrip().getCustomFieldsRevision();

        tripService.resumeRegistrations(staleTrip);

        assertFalse(reloadTrip().isRegistrationsPaused());

        assertCustomFieldPreserved();
        assertTravelerAnswerPreserved();

        assertEquals(
                originalRevision,
                reloadTrip().getCustomFieldsRevision());
    }

    @Test
    void preservesTravelerAnswersWhenEditingProfile() {

        Registration updated = reloadRegistration();

        saveTravelerAnswer();

        updated.setFirstName("Robert");
        updated.setEmail("robert@example.com");

        registrationService.updateRegistration(
                tripId,
                TRAVELER_NUMBER,
                updated).orElseThrow();

        Registration persisted = reloadRegistration();

        assertEquals("Robert", persisted.getFirstName());
        assertEquals("robert@example.com", persisted.getEmail());

        assertTravelerAnswerPreserved();
    }

    @Test
    void preservesGuestAnswersWhenEditingGuestProfile() {

        addGuest();

        Registration updated = reloadRegistration();

        saveTravelerAnswer();
        saveGuestAnswer();

        updated.getGuest().setPreferredName("Janie");
        updated.getGuest().setEmail("jane@example.com");

        registrationService.updateRegistration(
                tripId,
                TRAVELER_NUMBER,
                updated).orElseThrow();

        Registration persisted = reloadRegistration();

        assertEquals(
                "Janie",
                persisted.getGuest().getPreferredName());

        assertEquals(
                "jane@example.com",
                persisted.getGuest().getEmail());

        assertTravelerAnswerPreserved();
        assertGuestAnswerPreserved();
    }

    @Test
    void ignoresCustomAnswerChangesThroughProfileEditing() {

        addGuest();
        saveTravelerAnswer();
        saveGuestAnswer();

        long originalRevision = reloadTrip().getCustomFieldsRevision();

        Registration updated = reloadRegistration();

        updated.setFirstName("Robert");

        updated.setCustomFieldAnswers(
                List.of(answer("Injected traveler answer")));

        updated.getGuest().setCustomFieldAnswers(
                List.of(answer("Injected guest answer")));

        registrationService.updateRegistration(
                tripId,
                TRAVELER_NUMBER,
                updated).orElseThrow();

        assertEquals(
                "Robert",
                reloadRegistration().getFirstName());

        assertTravelerAnswerPreserved();
        assertGuestAnswerPreserved();

        assertEquals(
                originalRevision,
                reloadTrip().getCustomFieldsRevision());
    }

    @Test
    void createsManualTravelerWithEmptyCustomAnswers() {

        saveTravelerAnswer();

        Registration created = registrationCreationService
                .createManualRegistration(tripId);

        Registration persisted = registrationRepository
                .findById(created.getId())
                .orElseThrow();

        assertEquals(
                TRAVELER_NUMBER + 1,
                persisted.getTravelerNumber());

        assertTrue(persisted.isActive());

        assertNotNull(persisted.getCustomFieldAnswers());
        assertTrue(persisted.getCustomFieldAnswers().isEmpty());

        assertCustomFieldPreserved();
        assertTravelerAnswerPreserved();
    }

    @Test
    void initializesNewGuestWithEmptyCustomAnswers() {

        saveTravelerAnswer();

        Registration updated = reloadRegistration();

        Guest guest = new Guest();

        guest.setFirstName("Jane");
        guest.setLastName("Smith");

        guest.setCustomFieldAnswers(
                List.of(answer("Injected guest answer")));

        updated.setBringingGuest(true);
        updated.setGuest(guest);

        registrationService.updateRegistration(
                tripId,
                TRAVELER_NUMBER,
                updated).orElseThrow();

        Registration persisted = reloadRegistration();

        assertTrue(persisted.isBringingGuest());
        assertNotNull(persisted.getGuest());

        assertEquals(
                "Jane",
                persisted.getGuest().getFirstName());

        assertNotNull(
                persisted.getGuest().getCustomFieldAnswers());

        assertTrue(
                persisted.getGuest()
                        .getCustomFieldAnswers().isEmpty());

        assertTravelerAnswerPreserved();
    }

    @Test
    void removesGuestCustomAnswersWhenRemovingGuest() {

        addGuest();
        saveTravelerAnswer();
        saveGuestAnswer();

        assertTravelerAnswerPreserved();
        assertGuestAnswerPreserved();

        Registration updated = reloadRegistration();

        updated.setBringingGuest(false);
        updated.setGuest(null);

        registrationService.updateRegistration(
                tripId,
                TRAVELER_NUMBER,
                updated).orElseThrow();

        Registration persisted = reloadRegistration();

        assertFalse(persisted.isBringingGuest());
        assertNull(persisted.getGuest());
        assertTrue(persisted.isActive());

        assertTravelerAnswerPreserved();
        assertCustomFieldPreserved();

        // Adding another guest must not restore the removed answers.
        addGuest();

        Registration withNewGuest = reloadRegistration();

        assertTrue(withNewGuest.isBringingGuest());
        assertNotNull(withNewGuest.getGuest());

        assertNotNull(
                withNewGuest.getGuest().getCustomFieldAnswers());

        assertTrue(
                withNewGuest.getGuest()
                        .getCustomFieldAnswers().isEmpty());

        assertTravelerAnswerPreserved();
        assertCustomFieldPreserved();
    }

    @Test
    void preservesCustomAnswersWhenDeactivatingTraveler() {

        saveTravelerAnswer();

        long originalRevision = reloadTrip().getCustomFieldsRevision();

        registrationActivationService.deactivateTraveler(
                tripId, TRAVELER_NUMBER);

        assertFalse(reloadRegistration().isActive());

        assertTravelerAnswerPreserved();
        assertCustomFieldPreserved();

        assertEquals(
                originalRevision,
                reloadTrip().getCustomFieldsRevision());
    }

    @Test
    void preservesCustomAnswersWhenReactivatingTraveler() {

        saveTravelerAnswer();

        registrationActivationService.deactivateTraveler(
                tripId, TRAVELER_NUMBER);

        assertFalse(reloadRegistration().isActive());

        long originalRevision = reloadTrip().getCustomFieldsRevision();

        registrationActivationService.reactivateTraveler(
                tripId, TRAVELER_NUMBER);

        assertTrue(reloadRegistration().isActive());

        assertTravelerAnswerPreserved();
        assertCustomFieldPreserved();

        assertEquals(
                originalRevision,
                reloadTrip().getCustomFieldsRevision());
    }

    private Trip reloadTrip() {

        return tripRepository.findById(tripId)
                .orElseThrow();
    }

    private Registration reloadRegistration() {

        return registrationRepository
                .findById(registrationId)
                .orElseThrow();
    }

    private CustomFieldAnswer answer(String value) {

        CustomFieldAnswer answer = new CustomFieldAnswer();

        answer.setCustomFieldId(fieldId);
        answer.setAnswers(List.of(value));

        return answer;
    }

    private void saveTravelerAnswer() {

        customFieldAnswerService.saveTravelerAnswers(
                tripId,
                TRAVELER_NUMBER,
                List.of(answer("Original traveler answer")));
    }

    private void saveGuestAnswer() {

        customFieldAnswerService.saveGuestAnswers(
                tripId,
                TRAVELER_NUMBER,
                List.of(answer("Original guest answer")));
    }

    private void addGuest() {

        Registration updated = reloadRegistration();

        Guest guest = new Guest();

        guest.setFirstName("Jane");
        guest.setLastName("Smith");

        updated.setBringingGuest(true);
        updated.setGuest(guest);

        registrationService.updateRegistration(
                tripId,
                TRAVELER_NUMBER,
                updated).orElseThrow();
    }

    private void assertCustomFieldPreserved() {

        Trip persisted = reloadTrip();

        assertEquals(1, persisted.getCustomFields().size());

        TextField field = assertInstanceOf(
                TextField.class,
                persisted.getCustomFields().getFirst());

        assertEquals(fieldId, field.getId());
        assertEquals("Additional information?", field.getQuestion());
        assertEquals(CustomFieldScope.BOTH, field.getScope());
        assertTrue(field.isRequired());
        assertEquals(150, field.getMaxLength());
    }

    private void assertTravelerAnswerPreserved() {

        List<CustomFieldAnswer> answers = reloadRegistration().getCustomFieldAnswers();

        assertEquals(1, answers.size());

        assertEquals(
                fieldId,
                answers.getFirst().getCustomFieldId());

        assertEquals(
                List.of("Original traveler answer"),
                answers.getFirst().getAnswers());
    }

    private void assertGuestAnswerPreserved() {

        List<CustomFieldAnswer> answers = reloadRegistration().getGuest()
                .getCustomFieldAnswers();

        assertEquals(1, answers.size());

        assertEquals(
                fieldId,
                answers.getFirst().getCustomFieldId());

        assertEquals(
                List.of("Original guest answer"),
                answers.getFirst().getAnswers());
    }
}