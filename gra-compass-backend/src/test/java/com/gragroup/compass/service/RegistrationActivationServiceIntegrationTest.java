package com.gragroup.compass.service;

import com.gragroup.compass.model.Registration;
import com.gragroup.compass.model.Guest;
import com.gragroup.compass.model.ActivitySelection;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;

import java.util.List;
import java.util.NoSuchElementException;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import org.springframework.dao.DataAccessException;
import com.mongodb.MongoException;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class RegistrationActivationServiceIntegrationTest {

    @Autowired
    private RegistrationActivationService activationService;

    @Autowired
    private RegistrationService registrationService;

    @Autowired
    private MongoTemplate mongoTemplate;

    private String registrationId;

    private static final String TRIP_ID = "registration-activation-test-trip";

    private static final int TRAVELER_NUMBER = 1;

    @BeforeEach
    void setUp() {
        registrationId = UUID.randomUUID().toString();

        Registration registration = new Registration();
        registration.setId(registrationId);
        registration.setTripId(TRIP_ID);
        registration.setTravelerNumber(TRAVELER_NUMBER);
        registration.setFirstName("Robert");
        registration.setLastName("Smith");
        registration.setActive(true);

        mongoTemplate.save(registration);
    }

    @AfterEach
    void tearDown() {
        Registration registration = getRegistration();

        if (registration != null) {
            mongoTemplate.remove(registration);
        }
    }

    private Registration getRegistration() {
        return mongoTemplate.findById(
                registrationId, Registration.class);
    }

    private boolean attemptOperation(Runnable operation) {
        try {
            operation.run();
            return true;
        } catch (IllegalStateException | IllegalArgumentException exception) {
            return false;
        } catch (DataAccessException exception) {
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
            Callable<Boolean> secondOperation) throws Exception {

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
            assertTrue(executor.awaitTermination(10, TimeUnit.SECONDS));
        }
    }

    @Test
    void shouldDeactivateEligibleTraveler() {
        Registration result = activationService.deactivateTraveler(
                TRIP_ID, TRAVELER_NUMBER);

        assertFalse(result.isActive());
        assertFalse(getRegistration().isActive());
    }

    @Test
    void shouldRejectDeactivationWhenTravelerHasGuest() {
        Registration registration = getRegistration();
        registration.setBringingGuest(true);
        registration.setGuest(new Guest());

        mongoTemplate.save(registration);

        assertThrows(
                IllegalStateException.class,
                () -> activationService.deactivateTraveler(
                        TRIP_ID, TRAVELER_NUMBER));

        assertTrue(getRegistration().isActive());
        assertNotNull(getRegistration().getGuest());
    }

    @Test
    void shouldRejectDeactivationWhenGuestFlagIsTrue() {
        Registration registration = getRegistration();
        registration.setBringingGuest(true);

        mongoTemplate.save(registration);

        assertThrows(
                IllegalStateException.class,
                () -> activationService.deactivateTraveler(
                        TRIP_ID, TRAVELER_NUMBER));

        assertTrue(getRegistration().isActive());
    }

    @Test
    void shouldRejectDeactivationWhenGuestObjectExists() {
        Registration registration = getRegistration();
        registration.setBringingGuest(false);
        registration.setGuest(new Guest());

        mongoTemplate.save(registration);

        assertThrows(
                IllegalStateException.class,
                () -> activationService.deactivateTraveler(
                        TRIP_ID, TRAVELER_NUMBER));

        assertTrue(getRegistration().isActive());
    }

    @Test
    void shouldRejectDeactivationWhenTravelerHasReservations() {
        Registration registration = getRegistration();

        ActivitySelection selection = new ActivitySelection();
        selection.setActivityId("test-activity");
        selection.setSessionId(999);

        registration.setActivities(List.of(selection));

        mongoTemplate.save(registration);

        assertThrows(
                IllegalStateException.class,
                () -> activationService.deactivateTraveler(
                        TRIP_ID, TRAVELER_NUMBER));

        assertTrue(getRegistration().isActive());
        assertEquals(1, getRegistration().getActivities().size());
    }

    @Test
    void shouldAllowDeactivationWithEmptyActivityList() {
        Registration registration = getRegistration();
        registration.setActivities(List.of());

        mongoTemplate.save(registration);

        activationService.deactivateTraveler(
                TRIP_ID, TRAVELER_NUMBER);

        assertFalse(getRegistration().isActive());
    }

    @Test
    void shouldAllowRepeatedDeactivation() {
        activationService.deactivateTraveler(
                TRIP_ID, TRAVELER_NUMBER);

        Registration result = activationService.deactivateTraveler(
                TRIP_ID, TRAVELER_NUMBER);

        assertFalse(result.isActive());
        assertFalse(getRegistration().isActive());
    }

    @Test
    void shouldReactivateInactiveTraveler() {
        Registration registration = getRegistration();
        registration.setActive(false);

        mongoTemplate.save(registration);

        Registration result = activationService.reactivateTraveler(
                TRIP_ID, TRAVELER_NUMBER);

        assertTrue(result.isActive());
        assertTrue(getRegistration().isActive());
    }

    @Test
    void shouldAllowRepeatedReactivation() {
        Registration result = activationService.reactivateTraveler(
                TRIP_ID, TRAVELER_NUMBER);

        assertTrue(result.isActive());
        assertTrue(getRegistration().isActive());
    }

    @Test
    void shouldRejectDeactivationOfNonexistentTraveler() {
        assertThrows(
                NoSuchElementException.class,
                () -> activationService.deactivateTraveler(
                        TRIP_ID, 999999));
    }

    @Test
    void shouldRejectReactivationOfNonexistentTraveler() {
        assertThrows(
                NoSuchElementException.class,
                () -> activationService.reactivateTraveler(
                        TRIP_ID, 999999));
    }

    @Test
    void shouldPreserveProfileInformationWhenChangingStatus() {
        activationService.deactivateTraveler(
                TRIP_ID, TRAVELER_NUMBER);

        Registration inactive = getRegistration();

        assertEquals("Robert", inactive.getFirstName());
        assertEquals("Smith", inactive.getLastName());
        assertEquals(TRIP_ID, inactive.getTripId());
        assertEquals(TRAVELER_NUMBER, inactive.getTravelerNumber());

        activationService.reactivateTraveler(
                TRIP_ID, TRAVELER_NUMBER);

        Registration active = getRegistration();

        assertEquals("Robert", active.getFirstName());
        assertEquals("Smith", active.getLastName());
        assertEquals(TRIP_ID, active.getTripId());
        assertEquals(TRAVELER_NUMBER, active.getTravelerNumber());
        assertTrue(active.isActive());
    }

    @Test
    void shouldDeactivateLegacyRegistrationWithoutActiveField() {
        mongoTemplate.updateFirst(
                new Query(Criteria.where("_id").is(registrationId)),
                new Update().unset("isActive"),
                Registration.class);

        assertTrue(getRegistration().isActive());

        Registration result = activationService.deactivateTraveler(
                TRIP_ID, TRAVELER_NUMBER);

        assertFalse(result.isActive());
        assertFalse(getRegistration().isActive());
    }

    @Test
    void shouldIncludeLegacyRegistrationInActiveCounts() {
        mongoTemplate.updateFirst(
                new Query(Criteria.where("_id").is(registrationId)),
                new Update().unset("isActive"),
                Registration.class);

        assertEquals(1L,
                registrationService.countRegistrationsByTripId(TRIP_ID));

        assertEquals(1L,
                registrationService.countTravelersByTripId(TRIP_ID));
    }

    @Test
    void shouldDecreaseCountsWhenTravelerIsDeactivated() {
        assertEquals(1L,
                registrationService.countRegistrationsByTripId(TRIP_ID));

        assertEquals(1L,
                registrationService.countTravelersByTripId(TRIP_ID));

        activationService.deactivateTraveler(
                TRIP_ID, TRAVELER_NUMBER);

        assertEquals(0L,
                registrationService.countRegistrationsByTripId(TRIP_ID));

        assertEquals(0L,
                registrationService.countTravelersByTripId(TRIP_ID));
    }

    @Test
    void shouldRestoreCountsWhenTravelerIsReactivated() {
        activationService.deactivateTraveler(
                TRIP_ID, TRAVELER_NUMBER);

        assertEquals(0L,
                registrationService.countRegistrationsByTripId(TRIP_ID));

        assertEquals(0L,
                registrationService.countTravelersByTripId(TRIP_ID));

        activationService.reactivateTraveler(
                TRIP_ID, TRAVELER_NUMBER);

        assertEquals(1L,
                registrationService.countRegistrationsByTripId(TRIP_ID));

        assertEquals(1L,
                registrationService.countTravelersByTripId(TRIP_ID));
    }

    @Test
    void shouldPreventConcurrentGuestAdditionAndDeactivation()
            throws Exception {

        Registration updatedRegistration = getRegistration();

        Guest guest = new Guest();
        guest.setFirstName("Mary");
        guest.setLastName("Smith");

        updatedRegistration.setBringingGuest(true);
        updatedRegistration.setGuest(guest);

        List<Boolean> results = runConcurrentOperations(
                () -> attemptOperation(() -> activationService.deactivateTraveler(
                        TRIP_ID, TRAVELER_NUMBER)),

                () -> attemptOperation(() -> registrationService.updateRegistration(
                        TRIP_ID,
                        TRAVELER_NUMBER,
                        updatedRegistration).orElseThrow()));

        Registration persisted = getRegistration();

        assertNotNull(persisted);

        assertEquals(1L,
                results.stream().filter(Boolean::booleanValue).count());

        if (persisted.isActive()) {
            assertTrue(persisted.isBringingGuest());
            assertNotNull(persisted.getGuest());
        } else {
            assertFalse(persisted.isBringingGuest());
            assertNull(persisted.getGuest());
        }
    }

    @Test
    void shouldPreventConcurrentProfileUpdateFromReactivatingTraveler()
            throws Exception {

        Registration updatedRegistration = getRegistration();
        updatedRegistration.setFirstName("Bob");

        List<Boolean> results = runConcurrentOperations(
                () -> attemptOperation(() -> activationService.deactivateTraveler(
                        TRIP_ID, TRAVELER_NUMBER)),

                () -> attemptOperation(() -> registrationService.updateRegistration(
                        TRIP_ID,
                        TRAVELER_NUMBER,
                        updatedRegistration).orElseThrow()));

        Registration persisted = getRegistration();

        assertNotNull(persisted);
        assertTrue(results.get(0));
        assertFalse(persisted.isActive());

        if (results.get(1)) {
            assertEquals("Bob", persisted.getFirstName());
        } else {
            assertEquals("Robert", persisted.getFirstName());
        }
    }
}