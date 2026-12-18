package com.gragroup.compass.service;

import com.gragroup.compass.model.Registration;
import com.gragroup.compass.repository.RegistrationRepository;
import com.gragroup.compass.repository.TripRepository;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.dao.DataAccessResourceFailureException;
import org.mockito.ArgumentCaptor;

import java.time.LocalDate;
import java.util.NoSuchElementException;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class RegistrationCreationServiceTest {

    private RegistrationRepository registrationRepository;
    private TripRepository tripRepository;
    private RegistrationCreationService registrationCreationService;

    @BeforeEach
    void setUp() {

        registrationRepository = mock(RegistrationRepository.class);
        tripRepository = mock(TripRepository.class);

        registrationCreationService = new RegistrationCreationService(
                registrationRepository,
                tripRepository);
    }

    @Test
    void shouldCreateFirstRegistrationWithDefaultInformation() {

        when(tripRepository.existsById("trip123"))
                .thenReturn(true);

        when(registrationRepository
                .findFirstByTripIdOrderByTravelerNumberDesc("trip123"))
                .thenReturn(Optional.empty());

        when(registrationRepository.insert(any(Registration.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        Registration registration = registrationCreationService.createManualRegistration("trip123");

        assertEquals("trip123", registration.getTripId());
        assertEquals(1001, registration.getTravelerNumber());
        assertTrue(registration.isActive());

        assertEquals("Add", registration.getFirstName());
        assertEquals("Info", registration.getLastName());
        assertEquals("", registration.getPreferredName());
        assertEquals("addinfo@newtraveler.com", registration.getEmail());
        assertEquals("555-555-5555", registration.getPhone());
        assertEquals(LocalDate.of(1999, 9, 9), registration.getDateOfBirth());

        assertNotNull(registration.getAddress());
        assertEquals("000 No Street", registration.getAddress().getStreet());
        assertEquals("Cleveland", registration.getAddress().getCity());
        assertEquals("Ohio", registration.getAddress().getState());
        assertEquals("44102", registration.getAddress().getZipCode());

        assertFalse(registration.isTsaPrecheck());
        assertEquals("", registration.getPassportNumber());
        assertNull(registration.getPassportIssueDate());
        assertNull(registration.getPassportExpiration());
        assertEquals("", registration.getAirport());
        assertEquals("", registration.getSex());

        assertFalse(registration.isBringingGuest());
        assertNull(registration.getGuest());

        assertNotNull(registration.getEmergencyContact());
        assertEquals("", registration.getEmergencyContact().getName());
        assertEquals("", registration.getEmergencyContact().getRelationship());
        assertEquals("", registration.getEmergencyContact().getPhone());

        assertEquals("", registration.getAccessibility());
        assertEquals("", registration.getDietaryRequirements());
        assertEquals("", registration.getRole());

        assertNotNull(registration.getActivities());
        assertTrue(registration.getActivities().isEmpty());

        verify(registrationRepository).insert(registration);
        verify(registrationRepository, never()).save(any(Registration.class));
    }

    @Test
    void shouldIncrementHighestExistingTravelerNumber() {

        Registration existing = new Registration();
        existing.setTravelerNumber(1068);

        when(tripRepository.existsById("trip123"))
                .thenReturn(true);

        when(registrationRepository
                .findFirstByTripIdOrderByTravelerNumberDesc("trip123"))
                .thenReturn(Optional.of(existing));

        when(registrationRepository.insert(any(Registration.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        Registration registration = registrationCreationService.createManualRegistration("trip123");

        assertEquals(1069, registration.getTravelerNumber());
    }

    @Test
    void shouldIncludeInactiveRegistrationsWhenAssigningNumber() {

        Registration existing = new Registration();
        existing.setTravelerNumber(2071);
        existing.setActive(false);

        when(tripRepository.existsById("trip123"))
                .thenReturn(true);

        when(registrationRepository
                .findFirstByTripIdOrderByTravelerNumberDesc("trip123"))
                .thenReturn(Optional.of(existing));

        when(registrationRepository.insert(any(Registration.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        Registration registration = registrationCreationService.createManualRegistration("trip123");

        assertEquals(2072, registration.getTravelerNumber());
        assertTrue(registration.isActive());
    }

    @Test
    void shouldNotAssignNumberBelow1001() {

        Registration existing = new Registration();
        existing.setTravelerNumber(42);

        when(tripRepository.existsById("trip123"))
                .thenReturn(true);

        when(registrationRepository
                .findFirstByTripIdOrderByTravelerNumberDesc("trip123"))
                .thenReturn(Optional.of(existing));

        when(registrationRepository.insert(any(Registration.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        Registration registration = registrationCreationService.createManualRegistration("trip123");

        assertEquals(1001, registration.getTravelerNumber());
    }

    @Test
    void shouldRejectCreationForNonexistentTrip() {

        when(tripRepository.existsById("missingTrip"))
                .thenReturn(false);

        assertThrows(
                NoSuchElementException.class,
                () -> registrationCreationService
                        .createManualRegistration("missingTrip"));

        verifyNoInteractions(registrationRepository);
    }

    @Test
    void shouldRetryWhenTravelerNumberAlreadyExists() {

        Registration concurrentRegistration = new Registration();
        concurrentRegistration.setTravelerNumber(1001);

        when(tripRepository.existsById("trip123"))
                .thenReturn(true);

        when(registrationRepository
                .findFirstByTripIdOrderByTravelerNumberDesc("trip123"))
                .thenReturn(Optional.empty())
                .thenReturn(Optional.of(concurrentRegistration));

        when(registrationRepository.insert(any(Registration.class)))
                .thenThrow(new DuplicateKeyException("Duplicate traveler number"))
                .thenAnswer(invocation -> invocation.getArgument(0));

        Registration registration = registrationCreationService.createManualRegistration("trip123");

        assertEquals(1002, registration.getTravelerNumber());

        ArgumentCaptor<Registration> captor = ArgumentCaptor.forClass(Registration.class);

        verify(registrationRepository, times(2))
                .insert(captor.capture());

        assertEquals(1001, captor.getAllValues().get(0).getTravelerNumber());
        assertEquals(1002, captor.getAllValues().get(1).getTravelerNumber());

        assertNotSame(
                captor.getAllValues().get(0),
                captor.getAllValues().get(1));
    }

    @Test
    void shouldStopAfterFiveDuplicateKeyFailures() {

        when(tripRepository.existsById("trip123"))
                .thenReturn(true);

        when(registrationRepository
                .findFirstByTripIdOrderByTravelerNumberDesc("trip123"))
                .thenReturn(Optional.empty());

        when(registrationRepository.insert(any(Registration.class)))
                .thenThrow(new DuplicateKeyException("Duplicate traveler number"));

        IllegalStateException exception = assertThrows(
                IllegalStateException.class,
                () -> registrationCreationService
                        .createManualRegistration("trip123"));

        assertEquals(
                "Unable to assign a unique traveler number. Please retry.",
                exception.getMessage());

        verify(registrationRepository, times(5))
                .insert(any(Registration.class));

        verify(registrationRepository, times(5))
                .findFirstByTripIdOrderByTravelerNumberDesc("trip123");
    }

    @Test
    void shouldNotRetryUnrelatedDatabaseFailure() {

        when(tripRepository.existsById("trip123"))
                .thenReturn(true);

        when(registrationRepository
                .findFirstByTripIdOrderByTravelerNumberDesc("trip123"))
                .thenReturn(Optional.empty());

        DataAccessResourceFailureException databaseException = new DataAccessResourceFailureException(
                "Database unavailable");

        when(registrationRepository.insert(any(Registration.class)))
                .thenThrow(databaseException);

        DataAccessResourceFailureException exception = assertThrows(
                DataAccessResourceFailureException.class,
                () -> registrationCreationService
                        .createManualRegistration("trip123"));

        assertSame(databaseException, exception);

        verify(registrationRepository, times(1))
                .insert(any(Registration.class));
    }
}