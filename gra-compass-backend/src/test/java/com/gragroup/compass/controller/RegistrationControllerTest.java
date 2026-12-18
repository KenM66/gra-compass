package com.gragroup.compass.controller;

import com.gragroup.compass.model.Registration;
import com.gragroup.compass.service.RegistrationService;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.assertEquals;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.gragroup.compass.service.GuestActivityReservationRetryService;
import com.gragroup.compass.service.TravelerActivityReservationRetryService;

import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import java.util.NoSuchElementException;
import java.time.LocalDate;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.assertFalse;

import com.gragroup.compass.service.RegistrationActivationService;
import org.springframework.dao.DataIntegrityViolationException;
import com.mongodb.MongoException;

import jakarta.servlet.ServletException;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertSame;
import com.gragroup.compass.service.RegistrationCreationService;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;

@WebMvcTest(RegistrationController.class)
class RegistrationControllerTest {

        @Autowired
        private MockMvc mockMvc;

        @MockitoBean
        private RegistrationService registrationService;

        @MockitoBean
        private GuestActivityReservationRetryService guestActivityReservationRetryService;

        @MockitoBean
        private TravelerActivityReservationRetryService travelerActivityReservationRetryService;

        @MockitoBean
        private RegistrationActivationService registrationActivationService;
        @MockitoBean
        private RegistrationCreationService registrationCreationService;

        @Test
        void updatesRegistration() throws Exception {
                Registration updatedRegistration = new Registration();
                updatedRegistration.setId("registration123");
                updatedRegistration.setTripId("trip123");
                updatedRegistration.setTravelerNumber(1047);
                updatedRegistration.setFirstName("Bob");
                updatedRegistration.setLastName("Henderson");
                updatedRegistration.setEmail("bob@example.com");

                when(registrationService.updateRegistration(
                                org.mockito.ArgumentMatchers.eq("trip123"),
                                org.mockito.ArgumentMatchers.eq(1047),
                                any(Registration.class)))
                                .thenReturn(Optional.of(updatedRegistration));

                mockMvc.perform(put("/api/trips/trip123/registrations/1047")
                                .contentType("application/json")
                                .content("""
                                                {
                                                  "firstName": "Bob",
                                                  "lastName": "Henderson",
                                                  "email": "bob@example.com"
                                                }
                                                """))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.id").value("registration123"))
                                .andExpect(jsonPath("$.tripId").value("trip123"))
                                .andExpect(jsonPath("$.travelerNumber").value(1047))
                                .andExpect(jsonPath("$.firstName").value("Bob"))
                                .andExpect(jsonPath("$.lastName").value("Henderson"))
                                .andExpect(jsonPath("$.email").value("bob@example.com"));
        }

        @Test
        void updatesGuestPreferredNameAndPhone() throws Exception {

                when(registrationService.updateRegistration(
                                org.mockito.ArgumentMatchers.eq("trip123"),
                                org.mockito.ArgumentMatchers.eq(1047),
                                any(Registration.class)))
                                .thenAnswer(invocation -> {
                                        Registration registration = invocation.getArgument(2);

                                        assertEquals(
                                                        "Mandy",
                                                        registration.getGuest().getPreferredName());

                                        assertEquals(
                                                        "216-555-0199",
                                                        registration.getGuest().getPhone());

                                        registration.setId("registration123");
                                        registration.setTripId("trip123");
                                        registration.setTravelerNumber(1047);

                                        return Optional.of(registration);
                                });

                mockMvc.perform(put("/api/trips/trip123/registrations/1047")
                                .contentType("application/json")
                                .content("""
                                                {
                                                    "firstName": "Robert",
                                                    "lastName": "Henderson",
                                                    "bringingGuest": true,
                                                    "guest": {
                                                        "firstName": "Amanda",
                                                        "lastName": "Henderson",
                                                        "preferredName": "Mandy",
                                                        "email": "amanda@example.com",
                                                        "phone": "216-555-0199"
                                                    }
                                                }
                                                """))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.id").value("registration123"))
                                .andExpect(jsonPath("$.tripId").value("trip123"))
                                .andExpect(jsonPath("$.travelerNumber").value(1047))
                                .andExpect(jsonPath("$.guest.firstName").value("Amanda"))
                                .andExpect(jsonPath("$.guest.lastName").value("Henderson"))
                                .andExpect(jsonPath("$.guest.preferredName").value("Mandy"))
                                .andExpect(jsonPath("$.guest.email").value("amanda@example.com"))
                                .andExpect(jsonPath("$.guest.phone").value("216-555-0199"));

                verify(registrationService).updateRegistration(
                                org.mockito.ArgumentMatchers.eq("trip123"),
                                org.mockito.ArgumentMatchers.eq(1047),
                                any(Registration.class));
        }

        @Test
        void reservesGuestActivity() throws Exception {
                Registration registration = new Registration();
                registration.setId("registration123");
                registration.setTripId("trip123");
                registration.setTravelerNumber(1047);

                when(guestActivityReservationRetryService.reserveGuestActivity(
                                "trip123", 1047, "activity123", 1))
                                .thenReturn(registration);

                mockMvc.perform(put(
                                "/api/trips/trip123/registrations/1047/guest/activities/activity123/sessions/1"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.id").value("registration123"))
                                .andExpect(jsonPath("$.tripId").value("trip123"))
                                .andExpect(jsonPath("$.travelerNumber").value(1047));
        }

        @Test
        void returnsNotFoundWhenGuestActivityDoesNotExist() throws Exception {

                when(guestActivityReservationRetryService.reserveGuestActivity(
                                "trip123", 1047, "missingActivity", 1))
                                .thenThrow(new NoSuchElementException("Activity not found"));

                mockMvc.perform(put(
                                "/api/trips/trip123/registrations/1047/guest/activities/missingActivity/sessions/1"))
                                .andExpect(status().isNotFound());
        }

        @Test
        void returnsBadRequestWhenRegistrationHasNoGuest() throws Exception {

                when(guestActivityReservationRetryService.reserveGuestActivity(
                                "trip123", 1047, "activity123", 1))
                                .thenThrow(new IllegalArgumentException(
                                                "Registration does not have a guest"));

                mockMvc.perform(put(
                                "/api/trips/trip123/registrations/1047/guest/activities/activity123/sessions/1"))
                                .andExpect(status().isBadRequest());
        }

        @Test
        void returnsConflictWhenActivitySessionIsFull() throws Exception {

                when(guestActivityReservationRetryService.reserveGuestActivity(
                                "trip123", 1047, "activity123", 1))
                                .thenThrow(new IllegalStateException(
                                                "Activity session is full, inactive, or unavailable"));

                mockMvc.perform(put(
                                "/api/trips/trip123/registrations/1047/guest/activities/activity123/sessions/1"))
                                .andExpect(status().isConflict());
        }

        @Test
        void reservesTravelerActivity() throws Exception {
                Registration registration = new Registration();
                registration.setId("registration123");
                registration.setTripId("trip123");
                registration.setTravelerNumber(1047);

                when(travelerActivityReservationRetryService.reserveTravelerActivity(
                                "trip123", 1047, "activity123", 1))
                                .thenReturn(registration);

                mockMvc.perform(put(
                                "/api/trips/trip123/registrations/1047/activities/activity123/sessions/1"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.id").value("registration123"))
                                .andExpect(jsonPath("$.tripId").value("trip123"))
                                .andExpect(jsonPath("$.travelerNumber").value(1047));
        }

        @Test
        void returnsNotFoundWhenTravelerActivityDoesNotExist() throws Exception {

                when(travelerActivityReservationRetryService.reserveTravelerActivity(
                                "trip123", 1047, "missingActivity", 1))
                                .thenThrow(new NoSuchElementException("Activity not found"));

                mockMvc.perform(put(
                                "/api/trips/trip123/registrations/1047/activities/missingActivity/sessions/1"))
                                .andExpect(status().isNotFound());
        }

        @Test
        void returnsBadRequestWhenTravelerReservationIsInvalid() throws Exception {

                when(travelerActivityReservationRetryService.reserveTravelerActivity(
                                "trip123", 1047, "activity123", 1))
                                .thenThrow(new IllegalArgumentException("Invalid reservation"));

                mockMvc.perform(put(
                                "/api/trips/trip123/registrations/1047/activities/activity123/sessions/1"))
                                .andExpect(status().isBadRequest());
        }

        @Test
        void returnsConflictWhenTravelerActivitySessionIsUnavailable() throws Exception {

                when(travelerActivityReservationRetryService.reserveTravelerActivity(
                                "trip123", 1047, "activity123", 1))
                                .thenThrow(new IllegalStateException(
                                                "Activity session is full, inactive, or unavailable"));

                mockMvc.perform(put(
                                "/api/trips/trip123/registrations/1047/activities/activity123/sessions/1"))
                                .andExpect(status().isConflict());
        }

        @Test
        void cancelsTravelerActivity() throws Exception {

                Registration registration = new Registration();
                registration.setId("registration123");
                registration.setTripId("trip123");
                registration.setTravelerNumber(1047);

                when(travelerActivityReservationRetryService.cancelTravelerActivity(
                                "trip123", 1047, "activity123", 1))
                                .thenReturn(registration);

                mockMvc.perform(delete(
                                "/api/trips/trip123/registrations/1047/activities/activity123/sessions/1"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.id").value("registration123"))
                                .andExpect(jsonPath("$.tripId").value("trip123"))
                                .andExpect(jsonPath("$.travelerNumber").value(1047));
        }

        @Test
        void returnsNotFoundWhenTravelerCancellationReservationDoesNotExist()
                        throws Exception {

                when(travelerActivityReservationRetryService.cancelTravelerActivity(
                                "trip123", 1047, "activity123", 1))
                                .thenThrow(new NoSuchElementException(
                                                "Traveler activity reservation not found"));

                mockMvc.perform(delete(
                                "/api/trips/trip123/registrations/1047/activities/activity123/sessions/1"))
                                .andExpect(status().isNotFound());
        }

        @Test
        void returnsBadRequestWhenTravelerCancellationIsInvalid()
                        throws Exception {

                when(travelerActivityReservationRetryService.cancelTravelerActivity(
                                "trip123", 1047, "activity123", 1))
                                .thenThrow(new IllegalArgumentException(
                                                "Invalid cancellation"));

                mockMvc.perform(delete(
                                "/api/trips/trip123/registrations/1047/activities/activity123/sessions/1"))
                                .andExpect(status().isBadRequest());
        }

        @Test
        void returnsConflictWhenTravelerCancellationFails()
                        throws Exception {

                when(travelerActivityReservationRetryService.cancelTravelerActivity(
                                "trip123", 1047, "activity123", 1))
                                .thenThrow(new IllegalStateException(
                                                "Reserved seat could not be released"));

                mockMvc.perform(delete(
                                "/api/trips/trip123/registrations/1047/activities/activity123/sessions/1"))
                                .andExpect(status().isConflict());
        }

        // =====================================================
        // GUEST CANCELLATION TESTS
        // =====================================================

        @Test
        void cancelsGuestActivity() throws Exception {

                Registration registration = new Registration();
                registration.setId("registration123");
                registration.setTripId("trip123");
                registration.setTravelerNumber(1047);

                when(guestActivityReservationRetryService.cancelGuestActivity(
                                "trip123", 1047, "activity123", 1))
                                .thenReturn(registration);

                mockMvc.perform(delete(
                                "/api/trips/trip123/registrations/1047/guest/activities/activity123/sessions/1"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.id").value("registration123"))
                                .andExpect(jsonPath("$.tripId").value("trip123"))
                                .andExpect(jsonPath("$.travelerNumber").value(1047));

                verify(guestActivityReservationRetryService)
                                .cancelGuestActivity(
                                                "trip123", 1047, "activity123", 1);

                verifyNoMoreInteractions(guestActivityReservationRetryService);
        }

        @Test
        void returnsNotFoundWhenGuestCancellationReservationDoesNotExist()
                        throws Exception {

                when(guestActivityReservationRetryService.cancelGuestActivity(
                                "trip123", 1047, "activity123", 1))
                                .thenThrow(new NoSuchElementException(
                                                "Guest activity reservation not found"));

                mockMvc.perform(delete(
                                "/api/trips/trip123/registrations/1047/guest/activities/activity123/sessions/1"))
                                .andExpect(status().isNotFound());

                verify(guestActivityReservationRetryService)
                                .cancelGuestActivity(
                                                "trip123", 1047, "activity123", 1);
        }

        @Test
        void returnsBadRequestWhenGuestCancellationIsInvalid()
                        throws Exception {

                when(guestActivityReservationRetryService.cancelGuestActivity(
                                "trip123", 1047, "activity123", 1))
                                .thenThrow(new IllegalArgumentException(
                                                "Registration does not have a guest"));

                mockMvc.perform(delete(
                                "/api/trips/trip123/registrations/1047/guest/activities/activity123/sessions/1"))
                                .andExpect(status().isBadRequest());

                verify(guestActivityReservationRetryService)
                                .cancelGuestActivity(
                                                "trip123", 1047, "activity123", 1);
        }

        @Test
        void returnsConflictWhenGuestCancellationFails()
                        throws Exception {

                when(guestActivityReservationRetryService.cancelGuestActivity(
                                "trip123", 1047, "activity123", 1))
                                .thenThrow(new IllegalStateException(
                                                "Reserved seat could not be released"));

                mockMvc.perform(delete(
                                "/api/trips/trip123/registrations/1047/guest/activities/activity123/sessions/1"))
                                .andExpect(status().isConflict());

                verify(guestActivityReservationRetryService)
                                .cancelGuestActivity(
                                                "trip123", 1047, "activity123", 1);
        }

        // =====================================================
        // TRAVELER SESSION SWITCHING TESTS
        // =====================================================

        @Test
        void switchesTravelerActivitySession() throws Exception {

                Registration registration = new Registration();
                registration.setId("registration123");
                registration.setTripId("trip123");
                registration.setTravelerNumber(1047);

                when(travelerActivityReservationRetryService
                                .switchTravelerActivitySession(
                                                "trip123", 1047, "activity123", 1, 2))
                                .thenReturn(registration);

                mockMvc.perform(put(
                                "/api/trips/trip123/registrations/1047/activities/activity123/sessions/1/switch/2"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.id").value("registration123"))
                                .andExpect(jsonPath("$.tripId").value("trip123"))
                                .andExpect(jsonPath("$.travelerNumber").value(1047));

                verify(travelerActivityReservationRetryService)
                                .switchTravelerActivitySession(
                                                "trip123", 1047, "activity123", 1, 2);

                verifyNoMoreInteractions(travelerActivityReservationRetryService);
                verifyNoMoreInteractions(guestActivityReservationRetryService);
        }

        @Test
        void returnsNotFoundWhenTravelerSessionSwitchReservationDoesNotExist()
                        throws Exception {

                when(travelerActivityReservationRetryService
                                .switchTravelerActivitySession(
                                                "trip123", 1047, "activity123", 1, 2))
                                .thenThrow(new NoSuchElementException(
                                                "Traveler activity reservation not found"));

                mockMvc.perform(put(
                                "/api/trips/trip123/registrations/1047/activities/activity123/sessions/1/switch/2"))
                                .andExpect(status().isNotFound());

                verify(travelerActivityReservationRetryService)
                                .switchTravelerActivitySession(
                                                "trip123", 1047, "activity123", 1, 2);
        }

        @Test
        void returnsBadRequestWhenTravelerSwitchUsesIdenticalSessionIds()
                        throws Exception {

                when(travelerActivityReservationRetryService
                                .switchTravelerActivitySession(
                                                "trip123", 1047, "activity123", 1, 1))
                                .thenThrow(new IllegalArgumentException(
                                                "Replacement session must differ from current session"));

                mockMvc.perform(put(
                                "/api/trips/trip123/registrations/1047/activities/activity123/sessions/1/switch/1"))
                                .andExpect(status().isBadRequest());

                verify(travelerActivityReservationRetryService)
                                .switchTravelerActivitySession(
                                                "trip123", 1047, "activity123", 1, 1);
        }

        @Test
        void returnsConflictWhenTravelerReplacementSessionIsUnavailable()
                        throws Exception {

                when(travelerActivityReservationRetryService
                                .switchTravelerActivitySession(
                                                "trip123", 1047, "activity123", 1, 2))
                                .thenThrow(new IllegalStateException(
                                                "Activity session is full, inactive, or unavailable"));

                mockMvc.perform(put(
                                "/api/trips/trip123/registrations/1047/activities/activity123/sessions/1/switch/2"))
                                .andExpect(status().isConflict());

                verify(travelerActivityReservationRetryService)
                                .switchTravelerActivitySession(
                                                "trip123", 1047, "activity123", 1, 2);
        }

        // =====================================================
        // GUEST SESSION SWITCHING TESTS
        // =====================================================

        @Test
        void switchesGuestActivitySession() throws Exception {

                Registration registration = new Registration();
                registration.setId("registration123");
                registration.setTripId("trip123");
                registration.setTravelerNumber(1047);

                when(guestActivityReservationRetryService
                                .switchGuestActivitySession(
                                                "trip123", 1047, "activity123", 1, 2))
                                .thenReturn(registration);

                mockMvc.perform(put(
                                "/api/trips/trip123/registrations/1047/guest/activities/activity123/sessions/1/switch/2"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.id").value("registration123"))
                                .andExpect(jsonPath("$.tripId").value("trip123"))
                                .andExpect(jsonPath("$.travelerNumber").value(1047));

                verify(guestActivityReservationRetryService)
                                .switchGuestActivitySession(
                                                "trip123", 1047, "activity123", 1, 2);

                verifyNoMoreInteractions(guestActivityReservationRetryService);
                verifyNoMoreInteractions(travelerActivityReservationRetryService);
        }

        @Test
        void returnsNotFoundWhenGuestSessionSwitchReservationDoesNotExist()
                        throws Exception {

                when(guestActivityReservationRetryService
                                .switchGuestActivitySession(
                                                "trip123", 1047, "activity123", 1, 2))
                                .thenThrow(new NoSuchElementException(
                                                "Guest activity reservation not found"));

                mockMvc.perform(put(
                                "/api/trips/trip123/registrations/1047/guest/activities/activity123/sessions/1/switch/2"))
                                .andExpect(status().isNotFound());

                verify(guestActivityReservationRetryService)
                                .switchGuestActivitySession(
                                                "trip123", 1047, "activity123", 1, 2);
        }

        @Test
        void returnsBadRequestWhenGuestSwitchUsesIdenticalSessionIds()
                        throws Exception {

                when(guestActivityReservationRetryService
                                .switchGuestActivitySession(
                                                "trip123", 1047, "activity123", 1, 1))
                                .thenThrow(new IllegalArgumentException(
                                                "Replacement session must differ from current session"));

                mockMvc.perform(put(
                                "/api/trips/trip123/registrations/1047/guest/activities/activity123/sessions/1/switch/1"))
                                .andExpect(status().isBadRequest());

                verify(guestActivityReservationRetryService)
                                .switchGuestActivitySession(
                                                "trip123", 1047, "activity123", 1, 1);
        }

        @Test
        void returnsConflictWhenGuestReplacementSessionIsUnavailable()
                        throws Exception {

                when(guestActivityReservationRetryService
                                .switchGuestActivitySession(
                                                "trip123", 1047, "activity123", 1, 2))
                                .thenThrow(new IllegalStateException(
                                                "Activity session is full, inactive, or unavailable"));

                mockMvc.perform(put(
                                "/api/trips/trip123/registrations/1047/guest/activities/activity123/sessions/1/switch/2"))
                                .andExpect(status().isConflict());

                verify(guestActivityReservationRetryService)
                                .switchGuestActivitySession(
                                                "trip123", 1047, "activity123", 1, 2);
        }

        @Test
        void shouldAcceptAndReturnTravelerAndGuestDates() throws Exception {

                when(registrationService.updateRegistration(
                                org.mockito.ArgumentMatchers.eq("trip123"),
                                org.mockito.ArgumentMatchers.eq(1047),
                                any(Registration.class)))
                                .thenAnswer(invocation -> {

                                        Registration registration = invocation.getArgument(2);

                                        assertEquals(LocalDate.of(1987, 6, 9),
                                                        registration.getDateOfBirth());
                                        assertEquals(LocalDate.of(2024, 3, 15),
                                                        registration.getPassportIssueDate());
                                        assertEquals(LocalDate.of(2034, 3, 15),
                                                        registration.getPassportExpiration());

                                        assertEquals(LocalDate.of(1990, 8, 20),
                                                        registration.getGuest().getDateOfBirth());
                                        assertEquals(LocalDate.of(2025, 4, 10),
                                                        registration.getGuest().getPassportIssueDate());
                                        assertEquals(LocalDate.of(2035, 4, 10),
                                                        registration.getGuest().getPassportExpiration());

                                        return Optional.of(registration);
                                });

                mockMvc.perform(put("/api/trips/trip123/registrations/1047")
                                .contentType("application/json")
                                .content("""
                                                {
                                                    "dateOfBirth": "1987-06-09",
                                                    "passportIssueDate": "2024-03-15",
                                                    "passportExpiration": "2034-03-15",
                                                    "bringingGuest": true,
                                                    "guest": {
                                                        "dateOfBirth": "1990-08-20",
                                                        "passportIssueDate": "2025-04-10",
                                                        "passportExpiration": "2035-04-10"
                                                    }
                                                }
                                                """))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.dateOfBirth").value("1987-06-09"))
                                .andExpect(jsonPath("$.passportIssueDate").value("2024-03-15"))
                                .andExpect(jsonPath("$.passportExpiration").value("2034-03-15"))
                                .andExpect(jsonPath("$.guest.dateOfBirth").value("1990-08-20"))
                                .andExpect(jsonPath("$.guest.passportIssueDate").value("2025-04-10"))
                                .andExpect(jsonPath("$.guest.passportExpiration").value("2035-04-10"));
        }

        @Test
        void shouldAcceptEmptyAndNullDates() throws Exception {

                when(registrationService.updateRegistration(
                                org.mockito.ArgumentMatchers.eq("trip123"),
                                org.mockito.ArgumentMatchers.eq(1047),
                                any(Registration.class)))
                                .thenAnswer(invocation -> {

                                        Registration registration = invocation.getArgument(2);

                                        assertNull(registration.getDateOfBirth());
                                        assertNull(registration.getPassportIssueDate());
                                        assertNull(registration.getPassportExpiration());

                                        assertNull(registration.getGuest().getDateOfBirth());
                                        assertNull(registration.getGuest().getPassportIssueDate());
                                        assertNull(registration.getGuest().getPassportExpiration());

                                        return Optional.of(registration);
                                });

                mockMvc.perform(put("/api/trips/trip123/registrations/1047")
                                .contentType("application/json")
                                .content("""
                                                {
                                                    "dateOfBirth": "",
                                                    "passportIssueDate": null,
                                                    "passportExpiration": "",
                                                    "bringingGuest": true,
                                                    "guest": {
                                                        "dateOfBirth": null,
                                                        "passportIssueDate": "",
                                                        "passportExpiration": null
                                                    }
                                                }
                                                """))
                                .andExpect(status().isOk());
        }

        @Test
        void shouldRejectInvalidCalendarDate() throws Exception {

                mockMvc.perform(put("/api/trips/trip123/registrations/1047")
                                .contentType("application/json")
                                .content("""
                                                {
                                                    "passportIssueDate": "2026-02-30"
                                                }
                                                """))
                                .andExpect(status().isBadRequest());

                verifyNoInteractions(registrationService);
        }

        // =====================================================
        // REGISTRATION ACTIVATION MAPPING TESTS
        // =====================================================

        @Test
        void shouldDefaultRegistrationToActiveWhenStatusIsOmitted()
                        throws Exception {

                when(registrationService.updateRegistration(
                                org.mockito.ArgumentMatchers.eq("trip123"),
                                org.mockito.ArgumentMatchers.eq(1047),
                                any(Registration.class)))
                                .thenAnswer(invocation -> {

                                        Registration registration = invocation.getArgument(2);

                                        assertTrue(registration.isActive());

                                        return Optional.of(registration);
                                });

                mockMvc.perform(put("/api/trips/trip123/registrations/1047")
                                .contentType("application/json")
                                .content("""
                                                {
                                                    "firstName": "Robert"
                                                }
                                                """))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.isActive").value(true))
                                .andExpect(jsonPath("$.active").doesNotHaveJsonPath());
        }

        @Test
        void shouldAcceptAndReturnExplicitlyActiveRegistration()
                        throws Exception {

                when(registrationService.updateRegistration(
                                org.mockito.ArgumentMatchers.eq("trip123"),
                                org.mockito.ArgumentMatchers.eq(1047),
                                any(Registration.class)))
                                .thenAnswer(invocation -> {

                                        Registration registration = invocation.getArgument(2);

                                        assertTrue(registration.isActive());

                                        return Optional.of(registration);
                                });

                mockMvc.perform(put("/api/trips/trip123/registrations/1047")
                                .contentType("application/json")
                                .content("""
                                                {
                                                    "isActive": true
                                                }
                                                """))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.isActive").value(true))
                                .andExpect(jsonPath("$.active").doesNotHaveJsonPath());
        }

        @Test
        void shouldAcceptAndReturnExplicitlyInactiveRegistration()
                        throws Exception {

                when(registrationService.updateRegistration(
                                org.mockito.ArgumentMatchers.eq("trip123"),
                                org.mockito.ArgumentMatchers.eq(1047),
                                any(Registration.class)))
                                .thenAnswer(invocation -> {

                                        Registration registration = invocation.getArgument(2);

                                        assertFalse(registration.isActive());

                                        return Optional.of(registration);
                                });

                mockMvc.perform(put("/api/trips/trip123/registrations/1047")
                                .contentType("application/json")
                                .content("""
                                                {
                                                    "isActive": false
                                                }
                                                """))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.isActive").value(false))
                                .andExpect(jsonPath("$.active").doesNotHaveJsonPath());
        }

        @Test
        void deactivatesTraveler() throws Exception {
                Registration registration = new Registration();
                registration.setTripId("trip123");
                registration.setTravelerNumber(1047);
                registration.setActive(false);

                when(registrationActivationService.deactivateTraveler(
                                "trip123", 1047))
                                .thenReturn(registration);

                mockMvc.perform(put(
                                "/api/trips/trip123/registrations/1047/deactivate"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.tripId").value("trip123"))
                                .andExpect(jsonPath("$.travelerNumber").value(1047))
                                .andExpect(jsonPath("$.isActive").value(false));

                verify(registrationActivationService)
                                .deactivateTraveler("trip123", 1047);
        }

        @Test
        void reactivatesTraveler() throws Exception {
                Registration registration = new Registration();
                registration.setTripId("trip123");
                registration.setTravelerNumber(1047);
                registration.setActive(true);

                when(registrationActivationService.reactivateTraveler(
                                "trip123", 1047))
                                .thenReturn(registration);

                mockMvc.perform(put(
                                "/api/trips/trip123/registrations/1047/reactivate"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.tripId").value("trip123"))
                                .andExpect(jsonPath("$.travelerNumber").value(1047))
                                .andExpect(jsonPath("$.isActive").value(true));

                verify(registrationActivationService)
                                .reactivateTraveler("trip123", 1047);
        }

        @Test
        void returnsNotFoundWhenDeactivatingNonexistentTraveler()
                        throws Exception {

                when(registrationActivationService.deactivateTraveler(
                                "trip123", 1047))
                                .thenThrow(new NoSuchElementException(
                                                "Registration not found"));

                mockMvc.perform(put(
                                "/api/trips/trip123/registrations/1047/deactivate"))
                                .andExpect(status().isNotFound());

                verify(registrationActivationService)
                                .deactivateTraveler("trip123", 1047);
        }

        @Test
        void returnsNotFoundWhenReactivatingNonexistentTraveler()
                        throws Exception {

                when(registrationActivationService.reactivateTraveler(
                                "trip123", 1047))
                                .thenThrow(new NoSuchElementException(
                                                "Registration not found"));

                mockMvc.perform(put(
                                "/api/trips/trip123/registrations/1047/reactivate"))
                                .andExpect(status().isNotFound());

                verify(registrationActivationService)
                                .reactivateTraveler("trip123", 1047);
        }

        @Test
        void rejectsDeactivationWhenTravelerHasGuest()
                        throws Exception {

                String message = "Remove the guest before deactivating the traveler.";

                when(registrationActivationService.deactivateTraveler(
                                "trip123", 1047))
                                .thenThrow(new IllegalStateException(message));

                mockMvc.perform(put(
                                "/api/trips/trip123/registrations/1047/deactivate"))
                                .andExpect(status().isConflict())
                                .andExpect(jsonPath("$.message").value(message));
        }

        @Test
        void rejectsDeactivationWhenTravelerHasReservations()
                        throws Exception {

                String message = "Cancel all activity reservations before "
                                + "deactivating the traveler.";

                when(registrationActivationService.deactivateTraveler(
                                "trip123", 1047))
                                .thenThrow(new IllegalStateException(message));

                mockMvc.perform(put(
                                "/api/trips/trip123/registrations/1047/deactivate"))
                                .andExpect(status().isConflict())
                                .andExpect(jsonPath("$.message").value(message));
        }

        @Test
        void returnsConflictWhenActivationEncountersWriteConflict()
                        throws Exception {

                when(registrationActivationService.deactivateTraveler(
                                "trip123", 1047))
                                .thenThrow(new DataIntegrityViolationException(
                                                "Write conflict",
                                                new MongoException(112, "WriteConflict")));

                mockMvc.perform(put(
                                "/api/trips/trip123/registrations/1047/deactivate"))
                                .andExpect(status().isConflict())
                                .andExpect(jsonPath("$.message").value(
                                                "Registration changed concurrently. Please retry."));
        }

        @Test
        void returnsConflictWhenProfileUpdateEncountersWriteConflict()
                        throws Exception {

                when(registrationService.updateRegistration(
                                org.mockito.ArgumentMatchers.eq("trip123"),
                                org.mockito.ArgumentMatchers.eq(1047),
                                any(Registration.class)))
                                .thenThrow(new DataIntegrityViolationException(
                                                "Write conflict",
                                                new MongoException(112, "WriteConflict")));

                mockMvc.perform(put(
                                "/api/trips/trip123/registrations/1047")
                                .contentType("application/json")
                                .content("""
                                                {
                                                    "firstName": "Bob"
                                                }
                                                """))
                                .andExpect(status().isConflict())
                                .andExpect(jsonPath("$.message").value(
                                                "Registration changed concurrently. Please retry."));
        }

        @Test
        void returnsConflictWhenReactivationEncountersWriteConflict()
                        throws Exception {

                when(registrationActivationService.reactivateTraveler(
                                "trip123", 1047))
                                .thenThrow(new DataIntegrityViolationException(
                                                "Write conflict",
                                                new MongoException(112, "WriteConflict")));

                mockMvc.perform(put(
                                "/api/trips/trip123/registrations/1047/reactivate"))
                                .andExpect(status().isConflict())
                                .andExpect(jsonPath("$.message").value(
                                                "Registration changed concurrently. Please retry."));

                verify(registrationActivationService)
                                .reactivateTraveler("trip123", 1047);
        }

        @Test
        void doesNotTreatUnrelatedDatabaseErrorAsWriteConflict()
                        throws Exception {

                DataIntegrityViolationException databaseException = new DataIntegrityViolationException(
                                "Duplicate key",
                                new MongoException(11000, "DuplicateKey"));

                when(registrationActivationService.deactivateTraveler(
                                "trip123", 1047))
                                .thenThrow(databaseException);

                ServletException exception = assertThrows(
                                ServletException.class,
                                () -> mockMvc.perform(put(
                                                "/api/trips/trip123/registrations/1047/deactivate")));

                assertSame(databaseException, exception.getCause());

                verify(registrationActivationService)
                                .deactivateTraveler("trip123", 1047);
        }

        // =====================================================
        // MANUAL REGISTRATION CREATION TESTS
        // =====================================================

        @Test
        void shouldCreateManualRegistration() throws Exception {

                Registration registration = new Registration();

                registration.setId("registration123");
                registration.setTripId("trip123");
                registration.setTravelerNumber(1001);
                registration.setFirstName("Add");
                registration.setLastName("Info");
                registration.setEmail("addinfo@newtraveler.com");
                registration.setPhone("555-555-5555");
                registration.setDateOfBirth(LocalDate.of(1999, 9, 9));
                registration.setActive(true);

                when(registrationCreationService.createManualRegistration("trip123"))
                                .thenReturn(registration);

                mockMvc.perform(post("/api/trips/trip123/registrations"))
                                .andExpect(status().isCreated())
                                .andExpect(header().string(
                                                "Location",
                                                "/api/trips/trip123/registrations/1001"))
                                .andExpect(jsonPath("$.id").value("registration123"))
                                .andExpect(jsonPath("$.tripId").value("trip123"))
                                .andExpect(jsonPath("$.travelerNumber").value(1001))
                                .andExpect(jsonPath("$.firstName").value("Add"))
                                .andExpect(jsonPath("$.lastName").value("Info"))
                                .andExpect(jsonPath("$.email").value("addinfo@newtraveler.com"))
                                .andExpect(jsonPath("$.phone").value("555-555-5555"))
                                .andExpect(jsonPath("$.dateOfBirth").value("1999-09-09"))
                                .andExpect(jsonPath("$.isActive").value(true));

                verify(registrationCreationService)
                                .createManualRegistration("trip123");

                verifyNoInteractions(registrationService);
        }

        @Test
        void shouldReturnNotFoundWhenCreatingRegistrationForMissingTrip()
                        throws Exception {

                when(registrationCreationService.createManualRegistration("missingTrip"))
                                .thenThrow(new NoSuchElementException("Trip not found."));

                mockMvc.perform(post("/api/trips/missingTrip/registrations"))
                                .andExpect(status().isNotFound());

                verify(registrationCreationService)
                                .createManualRegistration("missingTrip");
        }

        @Test
        void shouldReturnConflictWhenTravelerNumberCannotBeAssigned()
                        throws Exception {

                String message = "Unable to assign a unique traveler number. Please retry.";

                when(registrationCreationService.createManualRegistration("trip123"))
                                .thenThrow(new IllegalStateException(message));

                mockMvc.perform(post("/api/trips/trip123/registrations"))
                                .andExpect(status().isConflict())
                                .andExpect(jsonPath("$.message").value(message));

                verify(registrationCreationService)
                                .createManualRegistration("trip123");
        }
}