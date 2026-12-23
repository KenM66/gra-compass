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
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionException;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.*;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class CustomFieldTransactionIntegrationTest {

        @Autowired
        private PlatformTransactionManager transactionManager;

        @Autowired
        private CustomFieldService customFieldService;

        @Autowired
        private CustomFieldAnswerService customFieldAnswerService;

        @Autowired
        private TripRepository tripRepository;

        @Autowired
        private RegistrationRepository registrationRepository;

        @Autowired
        private MongoTemplate mongoTemplate;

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

        @Test
        void preservesConcurrentCustomFieldCreation()
                        throws Exception {

                TextField firstField = textField(150);
                firstField.setQuestion("First question?");

                TextField secondField = textField(200);
                secondField.setQuestion("Second question?");

                List<Boolean> results = runConcurrentOperations(

                                () -> attemptOperation(() -> customFieldService.createCustomField(
                                                tripId, firstField)),

                                () -> attemptOperation(() -> customFieldService.createCustomField(
                                                tripId, secondField)));

                long successfulOperations = results.stream()
                                .filter(Boolean::booleanValue)
                                .count();

                assertTrue(successfulOperations >= 1);

                List<CustomField> persistedFields = reloadTrip().getCustomFields();

                assertEquals(
                                successfulOperations,
                                persistedFields.size());

                assertEquals(
                                results.get(0),
                                persistedFields.stream().anyMatch(field -> "First question?".equals(
                                                field.getQuestion())));

                assertEquals(
                                results.get(1),
                                persistedFields.stream().anyMatch(field -> "Second question?".equals(
                                                field.getQuestion())));

                // Retry any operation that encountered a conflict.

                if (!results.get(0)) {

                        customFieldService.createCustomField(
                                        tripId, firstField);
                }

                if (!results.get(1)) {

                        customFieldService.createCustomField(
                                        tripId, secondField);
                }

                Trip persisted = reloadTrip();

                assertEquals(2, persisted.getCustomFields().size());

                assertTrue(
                                persisted.getCustomFields().stream()
                                                .anyMatch(field -> "First question?".equals(
                                                                field.getQuestion())));

                assertTrue(
                                persisted.getCustomFields().stream()
                                                .anyMatch(field -> "Second question?".equals(
                                                                field.getQuestion())));

                assertEquals(
                                2L,
                                persisted.getCustomFields().stream()
                                                .map(CustomField::getId)
                                                .distinct()
                                                .count());

                assertEquals(2L, persisted.getCustomFieldsRevision());
        }

        @Test
        void preservesConcurrentTravelerAndGuestAnswers()
                        throws Exception {

                CustomField field = customFieldService
                                .createCustomField(tripId, textField(150));

                String fieldId = field.getId();

                List<CustomFieldAnswer> travelerAnswers = List.of(answer(fieldId, "Traveler answer"));

                List<CustomFieldAnswer> guestAnswers = List.of(answer(fieldId, "Guest answer"));

                List<Boolean> results = runConcurrentOperations(

                                () -> attemptOperation(() -> customFieldAnswerService
                                                .saveTravelerAnswers(
                                                                tripId,
                                                                TRAVELER_NUMBER,
                                                                travelerAnswers)),

                                () -> attemptOperation(() -> customFieldAnswerService
                                                .saveGuestAnswers(
                                                                tripId,
                                                                TRAVELER_NUMBER,
                                                                guestAnswers)));

                long successfulOperations = results.stream()
                                .filter(Boolean::booleanValue)
                                .count();

                assertTrue(successfulOperations >= 1);

                Registration persisted = reloadRegistration();

                assertEquals(
                                results.get(0) ? 1 : 0,
                                persisted.getCustomFieldAnswers().size());

                assertEquals(
                                results.get(1) ? 1 : 0,
                                persisted.getGuest()
                                                .getCustomFieldAnswers().size());

                if (results.get(0)) {

                        assertEquals(
                                        List.of("Traveler answer"),
                                        persisted.getCustomFieldAnswers()
                                                        .getFirst().getAnswers());
                }

                if (results.get(1)) {

                        assertEquals(
                                        List.of("Guest answer"),
                                        persisted.getGuest()
                                                        .getCustomFieldAnswers()
                                                        .getFirst().getAnswers());
                }

                assertEquals(
                                1L + successfulOperations,
                                reloadTrip().getCustomFieldsRevision());

                // Retry any operation that encountered a conflict.

                if (!results.get(0)) {

                        customFieldAnswerService.saveTravelerAnswers(
                                        tripId,
                                        TRAVELER_NUMBER,
                                        travelerAnswers);
                }

                if (!results.get(1)) {

                        customFieldAnswerService.saveGuestAnswers(
                                        tripId,
                                        TRAVELER_NUMBER,
                                        guestAnswers);
                }

                Registration finalRegistration = reloadRegistration();

                assertEquals(
                                1,
                                finalRegistration.getCustomFieldAnswers().size());

                assertEquals(
                                1,
                                finalRegistration.getGuest()
                                                .getCustomFieldAnswers().size());

                assertEquals(
                                fieldId,
                                finalRegistration.getCustomFieldAnswers()
                                                .getFirst().getCustomFieldId());

                assertEquals(
                                fieldId,
                                finalRegistration.getGuest()
                                                .getCustomFieldAnswers()
                                                .getFirst().getCustomFieldId());

                assertEquals(
                                List.of("Traveler answer"),
                                finalRegistration.getCustomFieldAnswers()
                                                .getFirst().getAnswers());

                assertEquals(
                                List.of("Guest answer"),
                                finalRegistration.getGuest()
                                                .getCustomFieldAnswers()
                                                .getFirst().getAnswers());

                assertEquals(
                                3L,
                                reloadTrip().getCustomFieldsRevision());
        }

        @Test
        void rollsBackTravelerAnswersAndTripRevision() {

                CustomField field = customFieldService
                                .createCustomField(tripId, textField(150));

                String fieldId = field.getId();

                customFieldAnswerService.saveTravelerAnswers(
                                tripId,
                                TRAVELER_NUMBER,
                                List.of(answer(fieldId, "Original answer")));

                long originalRevision = reloadTrip().getCustomFieldsRevision();

                TransactionTemplate transactionTemplate = new TransactionTemplate(transactionManager);

                IllegalStateException exception = assertThrows(
                                IllegalStateException.class,
                                () -> transactionTemplate.executeWithoutResult(status -> {

                                        customFieldAnswerService.saveTravelerAnswers(
                                                        tripId,
                                                        TRAVELER_NUMBER,
                                                        List.of(answer(
                                                                        fieldId, "Replacement answer")));

                                        assertEquals(
                                                        originalRevision + 1,
                                                        reloadTrip().getCustomFieldsRevision());

                                        assertEquals(
                                                        List.of("Replacement answer"),
                                                        reloadRegistration()
                                                                        .getCustomFieldAnswers()
                                                                        .getFirst().getAnswers());

                                        throw new IllegalStateException(
                                                        "Intentional transaction rollback");
                                }));

                assertEquals(
                                "Intentional transaction rollback",
                                exception.getMessage());

                assertEquals(
                                originalRevision,
                                reloadTrip().getCustomFieldsRevision());

                assertEquals(
                                List.of("Original answer"),
                                reloadRegistration()
                                                .getCustomFieldAnswers()
                                                .getFirst().getAnswers());
        }

        @Test
        void rollsBackGuestAnswersAndTripRevision() {

                CustomField field = customFieldService
                                .createCustomField(tripId, textField(150));

                String fieldId = field.getId();

                customFieldAnswerService.saveGuestAnswers(
                                tripId,
                                TRAVELER_NUMBER,
                                List.of(answer(fieldId, "Original guest answer")));

                long originalRevision = reloadTrip().getCustomFieldsRevision();

                TransactionTemplate transactionTemplate = new TransactionTemplate(transactionManager);

                IllegalStateException exception = assertThrows(
                                IllegalStateException.class,
                                () -> transactionTemplate.executeWithoutResult(status -> {

                                        customFieldAnswerService.saveGuestAnswers(
                                                        tripId,
                                                        TRAVELER_NUMBER,
                                                        List.of(answer(
                                                                        fieldId, "Replacement guest answer")));

                                        assertEquals(
                                                        originalRevision + 1,
                                                        reloadTrip().getCustomFieldsRevision());

                                        assertEquals(
                                                        List.of("Replacement guest answer"),
                                                        reloadRegistration()
                                                                        .getGuest()
                                                                        .getCustomFieldAnswers()
                                                                        .getFirst().getAnswers());

                                        throw new IllegalStateException(
                                                        "Intentional transaction rollback");
                                }));

                assertEquals(
                                "Intentional transaction rollback",
                                exception.getMessage());

                assertEquals(
                                originalRevision,
                                reloadTrip().getCustomFieldsRevision());

                assertEquals(
                                List.of("Original guest answer"),
                                reloadRegistration()
                                                .getGuest()
                                                .getCustomFieldAnswers()
                                                .getFirst().getAnswers());
        }

        @Test
        void rollsBackCustomFieldDefinitionAndRevision() {

                CustomField field = customFieldService
                                .createCustomField(tripId, textField(150));

                String fieldId = field.getId();

                long originalRevision = reloadTrip().getCustomFieldsRevision();

                TextField updatedField = textField(250);
                updatedField.setQuestion("Replacement question?");

                TransactionTemplate transactionTemplate = new TransactionTemplate(transactionManager);

                IllegalStateException exception = assertThrows(
                                IllegalStateException.class,
                                () -> transactionTemplate.executeWithoutResult(status -> {

                                        customFieldService.updateCustomField(
                                                        tripId, fieldId, updatedField);

                                        TextField updated = assertInstanceOf(
                                                        TextField.class,
                                                        reloadTrip().getCustomFields().getFirst());

                                        assertEquals(
                                                        "Replacement question?",
                                                        updated.getQuestion());

                                        assertEquals(250, updated.getMaxLength());

                                        assertEquals(
                                                        originalRevision + 1,
                                                        reloadTrip().getCustomFieldsRevision());

                                        throw new IllegalStateException(
                                                        "Intentional transaction rollback");
                                }));

                assertEquals(
                                "Intentional transaction rollback",
                                exception.getMessage());

                Trip persistedTrip = reloadTrip();

                TextField persisted = assertInstanceOf(
                                TextField.class,
                                persistedTrip.getCustomFields().getFirst());

                assertEquals(fieldId, persisted.getId());

                assertEquals(
                                "Additional information?",
                                persisted.getQuestion());

                assertEquals(150, persisted.getMaxLength());

                assertEquals(
                                originalRevision,
                                persistedTrip.getCustomFieldsRevision());
        }

        @Test
        void rejectsConflictingFieldCreationDuringOpenTransaction()
                        throws Exception {

                TransactionTemplate transactionTemplate = new TransactionTemplate(transactionManager);

                CountDownLatch firstWriteCompleted = new CountDownLatch(1);

                CountDownLatch allowCommit = new CountDownLatch(1);

                ExecutorService executor = Executors.newSingleThreadExecutor();

                try {

                        Future<?> firstOperation = executor
                                        .submit(() -> transactionTemplate.executeWithoutResult(status -> {

                                                TextField firstField = textField(150);
                                                firstField.setQuestion("First question?");

                                                customFieldService.createCustomField(
                                                                tripId, firstField);

                                                firstWriteCompleted.countDown();

                                                try {

                                                        if (!allowCommit.await(
                                                                        15, TimeUnit.SECONDS)) {

                                                                throw new IllegalStateException(
                                                                                "Timed out waiting to commit");
                                                        }

                                                } catch (InterruptedException exception) {

                                                        Thread.currentThread().interrupt();

                                                        throw new IllegalStateException(
                                                                        exception);
                                                }
                                        }));

                        assertTrue(
                                        firstWriteCompleted.await(
                                                        10, TimeUnit.SECONDS));

                        // The first transaction has written to the trip
                        // but has not committed.

                        assertTrue(
                                        reloadTrip().getCustomFields().isEmpty());

                        TextField secondField = textField(200);
                        secondField.setQuestion("Second question?");

                        RuntimeException exception = assertThrows(
                                        RuntimeException.class,
                                        () -> customFieldService.createCustomField(
                                                        tripId, secondField));

                        Throwable cause = exception;
                        boolean writeConflict = false;

                        while (cause != null) {

                                if (cause instanceof MongoException mongoException
                                                && mongoException.getCode() == 112) {

                                        writeConflict = true;
                                        break;
                                }

                                cause = cause.getCause();
                        }

                        assertTrue(
                                        writeConflict,
                                        "Expected MongoDB write conflict: " + exception);

                        allowCommit.countDown();

                        firstOperation.get(10, TimeUnit.SECONDS);

                        Trip persisted = reloadTrip();

                        assertEquals(
                                        1,
                                        persisted.getCustomFields().size());

                        assertEquals(
                                        "First question?",
                                        persisted.getCustomFields()
                                                        .getFirst().getQuestion());

                        assertEquals(
                                        1L,
                                        persisted.getCustomFieldsRevision());

                        // Retry after the first transaction commits.

                        customFieldService.createCustomField(
                                        tripId, secondField);

                        Trip finalTrip = reloadTrip();

                        assertEquals(
                                        2,
                                        finalTrip.getCustomFields().size());

                        assertEquals(
                                        "First question?",
                                        finalTrip.getCustomFields()
                                                        .get(0).getQuestion());

                        assertEquals(
                                        "Second question?",
                                        finalTrip.getCustomFields()
                                                        .get(1).getQuestion());

                        assertEquals(
                                        2L,
                                        finalTrip.getCustomFieldsRevision());

                } finally {

                        allowCommit.countDown();

                        executor.shutdownNow();

                        assertTrue(
                                        executor.awaitTermination(
                                                        10, TimeUnit.SECONDS));
                }
        }

        @Test
        void rollsBackRevisionWhenAnswerPersistenceConflicts()
                        throws Exception {

                CustomField field = customFieldService
                                .createCustomField(tripId, textField(150));

                String fieldId = field.getId();

                customFieldAnswerService.saveTravelerAnswers(
                                tripId,
                                TRAVELER_NUMBER,
                                List.of(answer(fieldId, "Original answer")));

                long originalRevision = reloadTrip().getCustomFieldsRevision();

                TransactionTemplate transactionTemplate = new TransactionTemplate(transactionManager);

                CountDownLatch registrationLocked = new CountDownLatch(1);

                CountDownLatch allowCommit = new CountDownLatch(1);

                ExecutorService executor = Executors.newSingleThreadExecutor();

                try {

                        Future<?> lockingOperation = executor
                                        .submit(() -> transactionTemplate.executeWithoutResult(status -> {

                                                var result = mongoTemplate.updateFirst(

                                                                Query.query(
                                                                                Criteria.where("id")
                                                                                                .is(registrationId)),

                                                                new Update().set(
                                                                                "firstName", "Robert"),

                                                                Registration.class);

                                                assertEquals(
                                                                1L, result.getMatchedCount());

                                                assertEquals(
                                                                1L, result.getModifiedCount());

                                                registrationLocked.countDown();

                                                try {

                                                        if (!allowCommit.await(
                                                                        15, TimeUnit.SECONDS)) {

                                                                throw new IllegalStateException(
                                                                                "Timed out waiting to commit");
                                                        }

                                                } catch (InterruptedException exception) {

                                                        Thread.currentThread().interrupt();

                                                        throw new IllegalStateException(
                                                                        exception);
                                                }
                                        }));

                        assertTrue(
                                        registrationLocked.await(
                                                        10, TimeUnit.SECONDS));

                        RuntimeException exception = assertThrows(
                                        RuntimeException.class,
                                        () -> customFieldAnswerService.saveTravelerAnswers(
                                                        tripId,
                                                        TRAVELER_NUMBER,
                                                        List.of(answer(
                                                                        fieldId, "Replacement answer"))));

                        Throwable cause = exception;
                        boolean writeConflict = false;

                        while (cause != null) {

                                if (cause instanceof MongoException mongoException
                                                && mongoException.getCode() == 112) {

                                        writeConflict = true;
                                        break;
                                }

                                cause = cause.getCause();
                        }

                        assertTrue(
                                        writeConflict,
                                        "Expected MongoDB write conflict: " + exception);

                        // The failed answer transaction must not leave
                        // behind an incremented trip revision.

                        assertEquals(
                                        originalRevision,
                                        reloadTrip().getCustomFieldsRevision());

                        assertEquals(
                                        List.of("Original answer"),
                                        reloadRegistration()
                                                        .getCustomFieldAnswers()
                                                        .getFirst().getAnswers());

                        allowCommit.countDown();

                        lockingOperation.get(10, TimeUnit.SECONDS);

                        assertEquals(
                                        "Robert",
                                        reloadRegistration().getFirstName());

                        assertEquals(
                                        originalRevision,
                                        reloadTrip().getCustomFieldsRevision());

                        // Retry after the conflicting transaction commits.

                        customFieldAnswerService.saveTravelerAnswers(
                                        tripId,
                                        TRAVELER_NUMBER,
                                        List.of(answer(
                                                        fieldId, "Replacement answer")));

                        Registration persisted = reloadRegistration();

                        assertEquals(
                                        "Robert",
                                        persisted.getFirstName());

                        assertEquals(
                                        List.of("Replacement answer"),
                                        persisted.getCustomFieldAnswers()
                                                        .getFirst().getAnswers());

                        assertEquals(
                                        originalRevision + 1,
                                        reloadTrip().getCustomFieldsRevision());

                } finally {

                        allowCommit.countDown();

                        executor.shutdownNow();

                        assertTrue(
                                        executor.awaitTermination(
                                                        10, TimeUnit.SECONDS));
                }
        }
}