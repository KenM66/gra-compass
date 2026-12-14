package com.gragroup.compass.service;

import com.gragroup.compass.model.ActivitySelection;
import com.gragroup.compass.model.Guest;
import com.gragroup.compass.model.Registration;
import com.gragroup.compass.repository.RegistrationRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.util.List;
import java.time.LocalDate;

class RegistrationServiceTest {

        private RegistrationRepository registrationRepository;
        private RegistrationService registrationService;

        @BeforeEach
        void setUp() {
                registrationRepository = Mockito.mock(RegistrationRepository.class);
                registrationService = new RegistrationService(registrationRepository);
        }

        @Test
        void updatesRegistrationWithoutChangingIdentityFields() {
                Registration existingRegistration = new Registration();
                existingRegistration.setId("registration123");
                existingRegistration.setTripId("trip123");
                existingRegistration.setTravelerNumber(1047);
                existingRegistration.setFirstName("Robert");
                existingRegistration.setLastName("Henderson");
                existingRegistration.setEmail("old@example.com");

                Registration updatedRegistration = new Registration();
                updatedRegistration.setId("differentRegistration");
                updatedRegistration.setTripId("differentTrip");
                updatedRegistration.setTravelerNumber(9999);
                updatedRegistration.setFirstName("Bob");
                updatedRegistration.setLastName("Henderson");
                updatedRegistration.setEmail("bob@example.com");

                when(registrationRepository.findByTripIdAndTravelerNumber(
                                "trip123", 1047))
                                .thenReturn(Optional.of(existingRegistration));

                when(registrationRepository.save(existingRegistration))
                                .thenReturn(existingRegistration);

                Optional<Registration> result = registrationService.updateRegistration(
                                "trip123",
                                1047,
                                updatedRegistration);

                assertTrue(result.isPresent());

                Registration savedRegistration = result.get();

                assertEquals("registration123", savedRegistration.getId());
                assertEquals("trip123", savedRegistration.getTripId());
                assertEquals(1047, savedRegistration.getTravelerNumber());

                assertEquals("Bob", savedRegistration.getFirstName());
                assertEquals("Henderson", savedRegistration.getLastName());
                assertEquals("bob@example.com", savedRegistration.getEmail());

                verify(registrationRepository)
                                .findByTripIdAndTravelerNumber("trip123", 1047);

                verify(registrationRepository).save(existingRegistration);
        }

        @Test
        void shouldRejectTravelerActivitySessionChange() {

                String tripId = "test-trip";
                int travelerNumber = 1;

                ActivitySelection existingSelection = new ActivitySelection();
                existingSelection.setActivityId("activity-123");
                existingSelection.setSessionId(1);

                Registration existing = new Registration();
                existing.setActivities(List.of(existingSelection));

                ActivitySelection changedSelection = new ActivitySelection();
                changedSelection.setActivityId("activity-123");
                changedSelection.setSessionId(2);

                Registration updated = new Registration();
                updated.setActivities(List.of(changedSelection));

                Mockito.when(registrationRepository.findByTripIdAndTravelerNumber(
                                tripId, travelerNumber)).thenReturn(Optional.of(existing));

                assertThrows(
                                IllegalArgumentException.class,
                                () -> registrationService.updateRegistration(
                                                tripId, travelerNumber, updated));

                Mockito.verify(registrationRepository, Mockito.never())
                                .save(Mockito.any(Registration.class));
        }

        @Test
        void shouldRejectGuestActivitySessionChange() {

                String tripId = "test-trip";
                int travelerNumber = 1;

                ActivitySelection existingSelection = new ActivitySelection();
                existingSelection.setActivityId("activity-123");
                existingSelection.setSessionId(1);

                Guest existingGuest = new Guest();
                existingGuest.setActivities(List.of(existingSelection));

                Registration existing = new Registration();
                existing.setBringingGuest(true);
                existing.setGuest(existingGuest);

                ActivitySelection changedSelection = new ActivitySelection();
                changedSelection.setActivityId("activity-123");
                changedSelection.setSessionId(2);

                Guest updatedGuest = new Guest();
                updatedGuest.setActivities(List.of(changedSelection));

                Registration updated = new Registration();
                updated.setBringingGuest(true);
                updated.setGuest(updatedGuest);

                Mockito.when(registrationRepository.findByTripIdAndTravelerNumber(
                                tripId, travelerNumber)).thenReturn(Optional.of(existing));

                assertThrows(
                                IllegalArgumentException.class,
                                () -> registrationService.updateRegistration(
                                                tripId, travelerNumber, updated));

                Mockito.verify(registrationRepository, Mockito.never())
                                .save(Mockito.any(Registration.class));
        }

        @Test
        void shouldRejectRemovingGuestWithActivityReservations() {

                String tripId = "test-trip";
                int travelerNumber = 1;

                ActivitySelection selection = new ActivitySelection();
                selection.setActivityId("activity-123");
                selection.setSessionId(1);

                Guest existingGuest = new Guest();
                existingGuest.setActivities(List.of(selection));

                Registration existing = new Registration();
                existing.setBringingGuest(true);
                existing.setGuest(existingGuest);

                Registration updated = new Registration();
                updated.setBringingGuest(false);
                updated.setGuest(existingGuest);

                Mockito.when(registrationRepository.findByTripIdAndTravelerNumber(
                                tripId, travelerNumber)).thenReturn(Optional.of(existing));

                assertThrows(
                                IllegalArgumentException.class,
                                () -> registrationService.updateRegistration(
                                                tripId, travelerNumber, updated));

                Mockito.verify(registrationRepository, Mockito.never())
                                .save(Mockito.any(Registration.class));
        }

        @Test
        void shouldAllowOrdinaryRegistrationUpdate() {

                String tripId = "test-trip";
                int travelerNumber = 1;

                ActivitySelection selection = new ActivitySelection();
                selection.setActivityId("activity-123");
                selection.setSessionId(1);

                Registration existing = new Registration();
                existing.setFirstName("John");
                existing.setActivities(List.of(selection));

                Registration updated = new Registration();
                updated.setFirstName("Johnny");
                updated.setActivities(List.of(selection));

                Mockito.when(registrationRepository.findByTripIdAndTravelerNumber(
                                tripId, travelerNumber)).thenReturn(Optional.of(existing));

                Mockito.when(registrationRepository.save(
                                Mockito.any(Registration.class))).thenAnswer(invocation -> invocation.getArgument(0));

                Optional<Registration> result = registrationService.updateRegistration(
                                tripId, travelerNumber, updated);

                assertTrue(result.isPresent());
                assertEquals("Johnny", result.get().getFirstName());

                Mockito.verify(registrationRepository)
                                .save(Mockito.any(Registration.class));
        }

        @Test
        void shouldUpdateGuestPreferredNameAndPhoneWhilePreservingReservations() {

                String tripId = "test-trip";
                int travelerNumber = 1047;

                ActivitySelection travelerSelection = new ActivitySelection();
                travelerSelection.setActivityId("activity-123");
                travelerSelection.setSessionId(1);

                ActivitySelection guestSelection = new ActivitySelection();
                guestSelection.setActivityId("activity-123");
                guestSelection.setSessionId(2);

                List<ActivitySelection> existingGuestActivities = List.of(guestSelection);

                Guest existingGuest = new Guest();
                existingGuest.setFirstName("Amanda");
                existingGuest.setLastName("Henderson");
                existingGuest.setPreferredName("Amy");
                existingGuest.setPhone("216-555-0100");
                existingGuest.setActivities(existingGuestActivities);

                Registration existing = new Registration();
                existing.setId("registration123");
                existing.setTripId(tripId);
                existing.setTravelerNumber(travelerNumber);
                existing.setFirstName("Robert");
                existing.setBringingGuest(true);
                existing.setGuest(existingGuest);
                existing.setActivities(List.of(travelerSelection));

                ActivitySelection submittedGuestSelection = new ActivitySelection();
                submittedGuestSelection.setActivityId("activity-123");
                submittedGuestSelection.setSessionId(2);

                Guest updatedGuest = new Guest();
                updatedGuest.setFirstName("Amanda");
                updatedGuest.setLastName("Henderson");
                updatedGuest.setPreferredName("Mandy");
                updatedGuest.setPhone("216-555-0199");
                updatedGuest.setActivities(List.of(submittedGuestSelection));

                Registration updated = new Registration();
                updated.setFirstName("Robert");
                updated.setBringingGuest(true);
                updated.setGuest(updatedGuest);
                updated.setActivities(List.of(travelerSelection));

                when(registrationRepository.findByTripIdAndTravelerNumber(
                                tripId, travelerNumber))
                                .thenReturn(Optional.of(existing));

                when(registrationRepository.save(any(Registration.class)))
                                .thenAnswer(invocation -> invocation.getArgument(0));

                Optional<Registration> result = registrationService.updateRegistration(
                                tripId, travelerNumber, updated);

                assertTrue(result.isPresent());

                Registration saved = result.get();

                assertEquals("registration123", saved.getId());
                assertEquals(tripId, saved.getTripId());
                assertEquals(travelerNumber, saved.getTravelerNumber());
                assertEquals("Robert", saved.getFirstName());

                assertTrue(saved.isBringingGuest());
                assertEquals("Amanda", saved.getGuest().getFirstName());
                assertEquals("Henderson", saved.getGuest().getLastName());
                assertEquals("Mandy", saved.getGuest().getPreferredName());
                assertEquals("216-555-0199", saved.getGuest().getPhone());

                assertEquals(List.of(travelerSelection), saved.getActivities());

                assertSame(
                                existingGuestActivities,
                                saved.getGuest().getActivities());

                verify(registrationRepository)
                                .findByTripIdAndTravelerNumber(tripId, travelerNumber);

                verify(registrationRepository).save(existing);

                verifyNoMoreInteractions(registrationRepository);
        }

        @Test
        void shouldAllowClearingGuestPreferredNameAndPhone() {

                String tripId = "test-trip";
                int travelerNumber = 1047;

                Guest existingGuest = new Guest();
                existingGuest.setFirstName("Amanda");
                existingGuest.setLastName("Henderson");
                existingGuest.setPreferredName("Mandy");
                existingGuest.setPhone("216-555-0199");

                Registration existing = new Registration();
                existing.setBringingGuest(true);
                existing.setGuest(existingGuest);

                Guest updatedGuest = new Guest();
                updatedGuest.setFirstName("Amanda");
                updatedGuest.setLastName("Henderson");
                updatedGuest.setPreferredName("");
                updatedGuest.setPhone("");

                Registration updated = new Registration();
                updated.setBringingGuest(true);
                updated.setGuest(updatedGuest);

                when(registrationRepository.findByTripIdAndTravelerNumber(
                                tripId, travelerNumber))
                                .thenReturn(Optional.of(existing));

                when(registrationRepository.save(any(Registration.class)))
                                .thenAnswer(invocation -> invocation.getArgument(0));

                Optional<Registration> result = registrationService.updateRegistration(
                                tripId, travelerNumber, updated);

                assertTrue(result.isPresent());

                Guest savedGuest = result.get().getGuest();

                assertEquals("Amanda", savedGuest.getFirstName());
                assertEquals("Henderson", savedGuest.getLastName());
                assertEquals("", savedGuest.getPreferredName());
                assertEquals("", savedGuest.getPhone());

                verify(registrationRepository)
                                .findByTripIdAndTravelerNumber(tripId, travelerNumber);

                verify(registrationRepository).save(existing);

                verifyNoMoreInteractions(registrationRepository);
        }

        @Test
        void shouldUpdateTravelerAndGuestDates() {

                Registration existing = new Registration();
                existing.setBringingGuest(true);
                existing.setGuest(new Guest());

                Registration updated = new Registration();
                updated.setBringingGuest(true);
                updated.setDateOfBirth(LocalDate.of(1987, 6, 9));
                updated.setPassportIssueDate(LocalDate.of(2024, 3, 15));
                updated.setPassportExpiration(LocalDate.of(2034, 3, 15));

                Guest guest = new Guest();
                guest.setDateOfBirth(LocalDate.of(1990, 8, 20));
                guest.setPassportIssueDate(LocalDate.of(2025, 4, 10));
                guest.setPassportExpiration(LocalDate.of(2035, 4, 10));

                updated.setGuest(guest);

                when(registrationRepository.findByTripIdAndTravelerNumber(
                                "trip123", 1047))
                                .thenReturn(Optional.of(existing));

                when(registrationRepository.save(any(Registration.class)))
                                .thenAnswer(invocation -> invocation.getArgument(0));

                Registration saved = registrationService.updateRegistration(
                                "trip123", 1047, updated).orElseThrow();

                assertEquals(LocalDate.of(1987, 6, 9), saved.getDateOfBirth());
                assertEquals(LocalDate.of(2024, 3, 15), saved.getPassportIssueDate());
                assertEquals(LocalDate.of(2034, 3, 15), saved.getPassportExpiration());

                assertEquals(LocalDate.of(1990, 8, 20), saved.getGuest().getDateOfBirth());
                assertEquals(LocalDate.of(2025, 4, 10), saved.getGuest().getPassportIssueDate());
                assertEquals(LocalDate.of(2035, 4, 10), saved.getGuest().getPassportExpiration());

                verify(registrationRepository).save(existing);
        }

        @Test
        void shouldAllowClearingTravelerAndGuestDates() {

                Registration existing = new Registration();
                existing.setBringingGuest(true);
                existing.setDateOfBirth(LocalDate.of(1987, 6, 9));
                existing.setPassportIssueDate(LocalDate.of(2024, 3, 15));
                existing.setPassportExpiration(LocalDate.of(2034, 3, 15));

                Guest existingGuest = new Guest();
                existingGuest.setDateOfBirth(LocalDate.of(1990, 8, 20));
                existingGuest.setPassportIssueDate(LocalDate.of(2025, 4, 10));
                existingGuest.setPassportExpiration(LocalDate.of(2035, 4, 10));

                existing.setGuest(existingGuest);

                Registration updated = new Registration();
                updated.setBringingGuest(true);
                updated.setGuest(new Guest());

                when(registrationRepository.findByTripIdAndTravelerNumber(
                                "trip123", 1047))
                                .thenReturn(Optional.of(existing));

                when(registrationRepository.save(any(Registration.class)))
                                .thenAnswer(invocation -> invocation.getArgument(0));

                Registration saved = registrationService.updateRegistration(
                                "trip123", 1047, updated).orElseThrow();

                assertNull(saved.getDateOfBirth());
                assertNull(saved.getPassportIssueDate());
                assertNull(saved.getPassportExpiration());

                assertNull(saved.getGuest().getDateOfBirth());
                assertNull(saved.getGuest().getPassportIssueDate());
                assertNull(saved.getGuest().getPassportExpiration());

                verify(registrationRepository).save(existing);
        }

        // =====================================================
        // REGISTRATION ACTIVATION SAFEGUARD TESTS
        // =====================================================

        @Test
        void shouldNotDeactivateThroughOrdinaryProfileUpdate() {

                Registration existing = new Registration();

                Registration updated = new Registration();
                updated.setActive(false);

                when(registrationRepository.findByTripIdAndTravelerNumber(
                                "trip123", 1047))
                                .thenReturn(Optional.of(existing));

                when(registrationRepository.save(any(Registration.class)))
                                .thenAnswer(invocation -> invocation.getArgument(0));

                Registration saved = registrationService.updateRegistration(
                                "trip123", 1047, updated).orElseThrow();

                assertTrue(saved.isActive());
        }

        @Test
        void shouldNotReactivateThroughOrdinaryProfileUpdate() {

                Registration existing = new Registration();
                existing.setActive(false);

                Registration updated = new Registration();
                updated.setActive(true);

                when(registrationRepository.findByTripIdAndTravelerNumber(
                                "trip123", 1047))
                                .thenReturn(Optional.of(existing));

                when(registrationRepository.save(any(Registration.class)))
                                .thenAnswer(invocation -> invocation.getArgument(0));

                Registration saved = registrationService.updateRegistration(
                                "trip123", 1047, updated).orElseThrow();

                assertFalse(saved.isActive());
        }

        @Test
        void shouldRejectAddingGuestToInactiveRegistration() {

                Registration existing = new Registration();
                existing.setActive(false);

                Registration updated = new Registration();
                updated.setActive(false);
                updated.setBringingGuest(true);
                updated.setGuest(new Guest());

                when(registrationRepository.findByTripIdAndTravelerNumber(
                                "trip123", 1047))
                                .thenReturn(Optional.of(existing));

                assertThrows(
                                IllegalArgumentException.class,
                                () -> registrationService.updateRegistration(
                                                "trip123", 1047, updated));

                verify(registrationRepository, never())
                                .save(any(Registration.class));
        }

        @Test
        void shouldAllowOrdinaryProfileEditForInactiveRegistration() {

                Registration existing = new Registration();
                existing.setActive(false);
                existing.setFirstName("Robert");

                Registration updated = new Registration();
                updated.setFirstName("Bob");

                when(registrationRepository.findByTripIdAndTravelerNumber(
                                "trip123", 1047))
                                .thenReturn(Optional.of(existing));

                when(registrationRepository.save(any(Registration.class)))
                                .thenAnswer(invocation -> invocation.getArgument(0));

                Registration saved = registrationService.updateRegistration(
                                "trip123", 1047, updated).orElseThrow();

                assertEquals("Bob", saved.getFirstName());
                assertFalse(saved.isActive());
        }

        // =====================================================
        // ACTIVE REGISTRATION COUNTING TESTS
        // =====================================================

        @Test
        void shouldExcludeInactiveRegistrationsFromTravelerCount() {

                Registration activeSolo = new Registration();

                Registration activeWithGuest = new Registration();
                activeWithGuest.setBringingGuest(true);
                activeWithGuest.setGuest(new Guest());

                Registration inactive = new Registration();
                inactive.setActive(false);

                when(registrationRepository.findByTripId("trip123"))
                                .thenReturn(List.of(
                                                activeSolo,
                                                activeWithGuest,
                                                inactive));

                assertEquals(
                                3L,
                                registrationService.countTravelersByTripId("trip123"));
        }

        @Test
        void shouldReturnZeroTravelersWhenAllRegistrationsAreInactive() {

                Registration first = new Registration();
                first.setActive(false);

                Registration second = new Registration();
                second.setActive(false);

                when(registrationRepository.findByTripId("trip123"))
                                .thenReturn(List.of(first, second));

                assertEquals(
                                0L,
                                registrationService.countTravelersByTripId("trip123"));
        }

        @Test
        void shouldExcludeInactiveRegistrationsFromRegistrationCount() {

                Registration activeSolo = new Registration();

                Registration activeWithGuest = new Registration();
                activeWithGuest.setBringingGuest(true);
                activeWithGuest.setGuest(new Guest());

                Registration inactive = new Registration();
                inactive.setActive(false);

                when(registrationRepository.findByTripId("trip123"))
                                .thenReturn(List.of(
                                                activeSolo,
                                                activeWithGuest,
                                                inactive));

                assertEquals(
                                2L,
                                registrationService.countRegistrationsByTripId("trip123"));
        }

        @Test
        void shouldReturnZeroRegistrationsWhenAllAreInactive() {

                Registration first = new Registration();
                first.setActive(false);

                Registration second = new Registration();
                second.setActive(false);

                when(registrationRepository.findByTripId("trip123"))
                                .thenReturn(List.of(first, second));

                assertEquals(
                                0L,
                                registrationService.countRegistrationsByTripId("trip123"));
        }

        @Test
        void shouldReturnZeroRegistrationsWhenTripHasNoRegistrations() {

                when(registrationRepository.findByTripId("trip123"))
                                .thenReturn(List.of());

                assertEquals(
                                0L,
                                registrationService.countRegistrationsByTripId("trip123"));
        }

}