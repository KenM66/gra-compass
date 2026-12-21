package com.gragroup.compass.service;

import com.gragroup.compass.model.Trip;
import com.gragroup.compass.model.Registration;
import com.gragroup.compass.model.Guest;
import com.gragroup.compass.model.customfield.*;
import com.gragroup.compass.repository.TripRepository;
import com.gragroup.compass.repository.RegistrationRepository;

import com.mongodb.MongoException;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessException;
import org.springframework.transaction.TransactionException;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.*;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class CustomFieldTransactionIntegrationTest {

    @Autowired
    private CustomFieldService customFieldService;

    @Autowired
    private CustomFieldAnswerService customFieldAnswerService;

    @Autowired
    private TripRepository tripRepository;

    @Autowired
    private RegistrationRepository registrationRepository;

    private String tripId;
    private String registrationId;

    private static final int TRAVELER_NUMBER = 1001;

    @BeforeEach
    void setUp() {

        tripId = "custom-field-transaction-test-"
                + UUID.randomUUID();

        registrationId = UUID.randomUUID().toString();

        Trip trip = new Trip();

        trip.setId(tripId);
        trip.setName("Custom Field Transaction Test");
        trip.setDestination("Test Destination");

        tripRepository.save(trip);

        Registration registration = new Registration();

        registration.setId(registrationId);
        registration.setTripId(tripId);
        registration.setTravelerNumber(TRAVELER_NUMBER);
        registration.setFirstName("John");
        registration.setLastName("Smith");
        registration.setActive(true);
        registration.setBringingGuest(true);

        Guest guest = new Guest();

        guest.setFirstName("Jane");
        guest.setLastName("Smith");

        registration.setGuest(guest);

        registrationRepository.save(registration);
    }

    @AfterEach
    void tearDown() {

        if (registrationId != null) {
            registrationRepository.deleteById(registrationId);
        }

        if (tripId != null) {
            tripRepository.deleteById(tripId);
        }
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

    private TextField textField(int maxLength) {

        TextField field = new TextField();

        field.setQuestion("Additional information?");
        field.setMaxLength(maxLength);
        field.setScope(CustomFieldScope.BOTH);

        return field;
    }

    private RadioField radioField() {

        RadioField field = new RadioField();

        field.setQuestion("Shirt size?");

        field.setOptions(new ArrayList<>(List.of(
                option("Small"),
                option("Medium"),
                option("Large"))));

        return field;
    }

    private FieldOption option(String label) {

        FieldOption option = new FieldOption();

        option.setLabel(label);

        return option;
    }

    private CustomFieldAnswer answer(
            String fieldId,
            String... values) {

        CustomFieldAnswer answer = new CustomFieldAnswer();

        answer.setCustomFieldId(fieldId);
        answer.setAnswers(List.of(values));

        return answer;
    }

    private boolean attemptOperation(Runnable operation) {

        try {

            operation.run();

            return true;

        } catch (IllegalArgumentException
                | IllegalStateException
                | java.util.NoSuchElementException exception) {

            return false;

        } catch (DataAccessException
                | TransactionException exception) {

            Throwable cause = exception;

            while (cause != null) {

                if (cause instanceof MongoException mongoException
                        && mongoException.getCode() == 112) {

                    return false;
                }

                cause = cause.getCause();
            }

            throw exception;
        }
    }

    private List<Boolean> runConcurrentOperations(
            Callable<Boolean> firstOperation,
            Callable<Boolean> secondOperation)
            throws Exception {

        ExecutorService executor = Executors.newFixedThreadPool(2);

        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);

        try {

            Future<Boolean> first = executor.submit(() -> {

                ready.countDown();
                start.await();

                return firstOperation.call();
            });

            Future<Boolean> second = executor.submit(() -> {

                ready.countDown();
                start.await();

                return secondOperation.call();
            });

            assertTrue(ready.await(10, TimeUnit.SECONDS));

            start.countDown();

            return List.of(
                    first.get(10, TimeUnit.SECONDS),
                    second.get(10, TimeUnit.SECONDS));

        } finally {

            start.countDown();

            executor.shutdownNow();

            assertTrue(
                    executor.awaitTermination(
                            10, TimeUnit.SECONDS));
        }
    }

    private void assertExactlyOneSucceeded(
            List<Boolean> results) {

        assertEquals(
                1L,
                results.stream()
                        .filter(Boolean::booleanValue)
                        .count());
    }

    // Incompatible concurrent operations

    @Test
    void preventsConcurrentFieldDeletionAndAnswerSubmission()
            throws Exception {

        CustomField field = customFieldService
                .createCustomField(tripId, textField(150));

        String fieldId = field.getId();

        List<Boolean> results = runConcurrentOperations(

                () -> attemptOperation(() -> customFieldService.deleteCustomField(
                        tripId, fieldId)),

                () -> attemptOperation(() -> customFieldAnswerService.saveTravelerAnswers(
                        tripId,
                        TRAVELER_NUMBER,
                        List.of(answer(
                                fieldId, "Hello")))));

        assertExactlyOneSucceeded(results);

        Trip trip = reloadTrip();

        Registration registration = reloadRegistration();

        if (results.get(0)) {

            assertTrue(trip.getCustomFields().isEmpty());

            assertTrue(
                    registration.getCustomFieldAnswers()
                            .isEmpty());

        } else {

            assertEquals(1, trip.getCustomFields().size());

            assertEquals(
                    fieldId,
                    trip.getCustomFields().getFirst().getId());

            assertEquals(
                    fieldId,
                    registration.getCustomFieldAnswers()
                            .getFirst().getCustomFieldId());

            assertEquals(
                    List.of("Hello"),
                    registration.getCustomFieldAnswers()
                            .getFirst().getAnswers());
        }
    }

    @Test
    void preventsConcurrentOptionRemovalAndSelection()
            throws Exception {

        RadioField field = (RadioField) customFieldService.createCustomField(
                tripId, radioField());

        String fieldId = field.getId();

        String removedOptionId = field.getOptions().getFirst().getId();

        field.getOptions().removeFirst();

        List<Boolean> results = runConcurrentOperations(

                () -> attemptOperation(() -> customFieldService.updateCustomField(
                        tripId, fieldId, field)),

                () -> attemptOperation(() -> customFieldAnswerService.saveTravelerAnswers(
                        tripId,
                        TRAVELER_NUMBER,
                        List.of(answer(
                                fieldId,
                                removedOptionId)))));

        assertExactlyOneSucceeded(results);

        RadioField persisted = assertInstanceOf(
                RadioField.class,
                reloadTrip().getCustomFields().getFirst());

        Registration registration = reloadRegistration();

        boolean optionExists = persisted.getOptions()
                .stream()
                .anyMatch(option -> removedOptionId.equals(option.getId()));

        if (results.get(0)) {

            assertFalse(optionExists);

            assertEquals(2, persisted.getOptions().size());

            assertTrue(
                    registration.getCustomFieldAnswers()
                            .isEmpty());

        } else {

            assertTrue(optionExists);

            assertEquals(3, persisted.getOptions().size());

            assertEquals(
                    List.of(removedOptionId),
                    registration.getCustomFieldAnswers()
                            .getFirst().getAnswers());
        }
    }

    @Test
    void preventsConcurrentTypeChangeAndAnswerSubmission()
            throws Exception {

        CustomField field = customFieldService
                .createCustomField(tripId, textField(150));

        String fieldId = field.getId();

        List<Boolean> results = runConcurrentOperations(

                () -> attemptOperation(() -> customFieldService.updateCustomField(
                        tripId, fieldId, radioField())),

                () -> attemptOperation(() -> customFieldAnswerService.saveTravelerAnswers(
                        tripId,
                        TRAVELER_NUMBER,
                        List.of(answer(
                                fieldId, "Text answer")))));

        assertExactlyOneSucceeded(results);

        CustomField persisted = reloadTrip().getCustomFields().getFirst();

        Registration registration = reloadRegistration();

        assertEquals(fieldId, persisted.getId());

        if (results.get(0)) {

            assertInstanceOf(RadioField.class, persisted);

            assertTrue(
                    registration.getCustomFieldAnswers()
                            .isEmpty());

        } else {

            assertInstanceOf(TextField.class, persisted);

            assertEquals(
                    List.of("Text answer"),
                    registration.getCustomFieldAnswers()
                            .getFirst().getAnswers());
        }
    }

    @Test
    void preventsConcurrentLengthReductionAndLongAnswer()
            throws Exception {

        CustomField field = customFieldService
                .createCustomField(tripId, textField(150));

        String fieldId = field.getId();

        String longAnswer = "A".repeat(100);

        List<Boolean> results = runConcurrentOperations(

                () -> attemptOperation(() -> customFieldService.updateCustomField(
                        tripId, fieldId, textField(50))),

                () -> attemptOperation(() -> customFieldAnswerService.saveTravelerAnswers(
                        tripId,
                        TRAVELER_NUMBER,
                        List.of(answer(
                                fieldId, longAnswer)))));

        assertExactlyOneSucceeded(results);

        TextField persisted = assertInstanceOf(
                TextField.class,
                reloadTrip().getCustomFields().getFirst());

        Registration registration = reloadRegistration();

        if (results.get(0)) {

            assertEquals(50, persisted.getMaxLength());

            assertTrue(
                    registration.getCustomFieldAnswers()
                            .isEmpty());

        } else {

            assertEquals(150, persisted.getMaxLength());

            assertEquals(
                    List.of(longAnswer),
                    registration.getCustomFieldAnswers()
                            .getFirst().getAnswers());
        }
    }

    @Test
    void preventsConcurrentScopeRestrictionAndGuestAnswer()
            throws Exception {

        CustomField field = customFieldService
                .createCustomField(tripId, textField(150));

        String fieldId = field.getId();

        TextField restricted = textField(150);

        restricted.setScope(
                CustomFieldScope.REGISTRATION_ONLY);

        List<Boolean> results = runConcurrentOperations(

                () -> attemptOperation(() -> customFieldService.updateCustomField(
                        tripId, fieldId, restricted)),

                () -> attemptOperation(() -> customFieldAnswerService.saveGuestAnswers(
                        tripId,
                        TRAVELER_NUMBER,
                        List.of(answer(
                                fieldId, "Guest answer")))));

        assertExactlyOneSucceeded(results);

        CustomField persisted = reloadTrip().getCustomFields().getFirst();

        Guest guest = reloadRegistration().getGuest();

        assertNotNull(guest);

        if (results.get(0)) {

            assertEquals(
                    CustomFieldScope.REGISTRATION_ONLY,
                    persisted.getScope());

            assertTrue(
                    guest.getCustomFieldAnswers().isEmpty());

        } else {

            assertEquals(
                    CustomFieldScope.BOTH,
                    persisted.getScope());

            assertEquals(
                    List.of("Guest answer"),
                    guest.getCustomFieldAnswers()
                            .getFirst().getAnswers());
        }
    }
}