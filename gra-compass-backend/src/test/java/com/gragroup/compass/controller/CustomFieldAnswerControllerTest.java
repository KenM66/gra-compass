package com.gragroup.compass.controller;

import com.gragroup.compass.model.Registration;
import com.gragroup.compass.model.Guest;
import com.gragroup.compass.model.customfield.CustomFieldAnswer;
import com.gragroup.compass.service.CustomFieldAnswerService;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.NoSuchElementException;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(CustomFieldAnswerController.class)
class CustomFieldAnswerControllerTest {

    private static final String BASE_URL = "/api/trips/trip123/registrations/1001";

    private static final String TRAVELER_URL = BASE_URL + "/custom-field-answers";

    private static final String GUEST_URL = BASE_URL + "/guest/custom-field-answers";

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private CustomFieldAnswerService customFieldAnswerService;

    private Registration registration() {

        Registration registration = new Registration();
        registration.setId("reg123");
        registration.setTripId("trip123");
        registration.setTravelerNumber(1001);
        registration.setFirstName("John");
        registration.setLastName("Smith");

        return registration;
    }

    @Test
    void savesTravelerTextAnswer() throws Exception {

        when(customFieldAnswerService.saveTravelerAnswers(
                eq("trip123"), eq(1001), anyList()))
                .thenAnswer(invocation -> {

                    List<CustomFieldAnswer> answers = invocation.getArgument(2);

                    assertEquals(1, answers.size());

                    assertEquals(
                            "text-1",
                            answers.getFirst().getCustomFieldId());

                    assertEquals(
                            List.of("Hello"),
                            answers.getFirst().getAnswers());

                    Registration registration = registration();

                    registration.setCustomFieldAnswers(answers);

                    return registration;
                });

        mockMvc.perform(put(TRAVELER_URL)
                .contentType("application/json")
                .content("""
                        [
                            {
                                "customFieldId": "text-1",
                                "answers": ["Hello"]
                            }
                        ]
                        """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value("reg123"))
                .andExpect(jsonPath("$.travelerNumber").value(1001))
                .andExpect(jsonPath("$.customFieldAnswers[0].customFieldId")
                        .value("text-1"))
                .andExpect(jsonPath("$.customFieldAnswers[0].answers[0]")
                        .value("Hello"));
    }

    @Test
    void savesMultipleTravelerAnswers() throws Exception {

        when(customFieldAnswerService.saveTravelerAnswers(
                eq("trip123"), eq(1001), anyList()))
                .thenAnswer(invocation -> {

                    List<CustomFieldAnswer> answers = invocation.getArgument(2);

                    assertEquals(3, answers.size());

                    assertEquals(
                            List.of("medium"),
                            answers.get(1).getAnswers());

                    assertEquals(
                            List.of("hat", "shirt"),
                            answers.get(2).getAnswers());

                    Registration registration = registration();

                    registration.setCustomFieldAnswers(answers);

                    return registration;
                });

        mockMvc.perform(put(TRAVELER_URL)
                .contentType("application/json")
                .content("""
                        [
                            {
                                "customFieldId": "text-1",
                                "answers": ["Hello"]
                            },
                            {
                                "customFieldId": "radio-1",
                                "answers": ["medium"]
                            },
                            {
                                "customFieldId": "checkbox-1",
                                "answers": ["hat", "shirt"]
                            }
                        ]
                        """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.customFieldAnswers.length()")
                        .value(3))
                .andExpect(jsonPath("$.customFieldAnswers[2].answers.length()")
                        .value(2));
    }

    @Test
    void clearsTravelerAnswers() throws Exception {

        when(customFieldAnswerService.saveTravelerAnswers(
                "trip123", 1001, List.of()))
                .thenReturn(registration());

        mockMvc.perform(put(TRAVELER_URL)
                .contentType("application/json")
                .content("[]"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.customFieldAnswers.length()")
                        .value(0));

        verify(customFieldAnswerService)
                .saveTravelerAnswers(
                        "trip123", 1001, List.of());
    }

    @Test
    void savesGuestAnswers() throws Exception {

        when(customFieldAnswerService.saveGuestAnswers(
                eq("trip123"), eq(1001), anyList()))
                .thenAnswer(invocation -> {

                    List<CustomFieldAnswer> answers = invocation.getArgument(2);

                    assertEquals(1, answers.size());

                    assertEquals(
                            List.of("small"),
                            answers.getFirst().getAnswers());

                    Registration registration = registration();

                    Guest guest = new Guest();
                    guest.setFirstName("Jane");
                    guest.setCustomFieldAnswers(answers);

                    registration.setBringingGuest(true);
                    registration.setGuest(guest);

                    return registration;
                });

        mockMvc.perform(put(GUEST_URL)
                .contentType("application/json")
                .content("""
                        [
                            {
                                "customFieldId": "radio-1",
                                "answers": ["small"]
                            }
                        ]
                        """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.guest.firstName")
                        .value("Jane"))
                .andExpect(jsonPath("$.guest.customFieldAnswers[0].customFieldId")
                        .value("radio-1"))
                .andExpect(jsonPath("$.guest.customFieldAnswers[0].answers[0]")
                        .value("small"))
                .andExpect(jsonPath("$.customFieldAnswers.length()")
                        .value(0));

        verify(customFieldAnswerService, never())
                .saveTravelerAnswers(
                        anyString(), anyInt(), anyList());
    }

    @Test
    void clearsGuestAnswers() throws Exception {

        Registration registration = registration();

        registration.setBringingGuest(true);
        registration.setGuest(new Guest());

        when(customFieldAnswerService.saveGuestAnswers(
                "trip123", 1001, List.of()))
                .thenReturn(registration);

        mockMvc.perform(put(GUEST_URL)
                .contentType("application/json")
                .content("[]"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.guest.customFieldAnswers.length()")
                        .value(0));
    }

    @Test
    void returnsNotFoundForMissingTrip() throws Exception {

        when(customFieldAnswerService.saveTravelerAnswers(
                eq("trip123"), eq(1001), anyList()))
                .thenThrow(new NoSuchElementException(
                        "Trip not found."));

        mockMvc.perform(put(TRAVELER_URL)
                .contentType("application/json")
                .content("[]"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message")
                        .value("Trip not found."));
    }

    @Test
    void returnsNotFoundForMissingRegistration()
            throws Exception {

        when(customFieldAnswerService.saveGuestAnswers(
                eq("trip123"), eq(1001), anyList()))
                .thenThrow(new NoSuchElementException(
                        "Registration not found."));

        mockMvc.perform(put(GUEST_URL)
                .contentType("application/json")
                .content("[]"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message")
                        .value("Registration not found."));
    }

    @Test
    void returnsBadRequestForInvalidTravelerAnswer()
            throws Exception {

        when(customFieldAnswerService.saveTravelerAnswers(
                eq("trip123"), eq(1001), anyList()))
                .thenThrow(new IllegalArgumentException(
                        "Invalid custom field option."));

        mockMvc.perform(put(TRAVELER_URL)
                .contentType("application/json")
                .content("""
                        [
                            {
                                "customFieldId": "radio-1",
                                "answers": ["unknown"]
                            }
                        ]
                        """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message")
                        .value("Invalid custom field option."));
    }

    @Test
    void returnsBadRequestForInvalidGuestScope()
            throws Exception {

        String message = "This custom field does not apply to guests.";

        when(customFieldAnswerService.saveGuestAnswers(
                eq("trip123"), eq(1001), anyList()))
                .thenThrow(new IllegalArgumentException(message));

        mockMvc.perform(put(GUEST_URL)
                .contentType("application/json")
                .content("""
                        [
                            {
                                "customFieldId": "text-1",
                                "answers": ["Hello"]
                            }
                        ]
                        """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(message));
    }

    @Test
    void returnsConflictWhenRegistrationHasNoGuest()
            throws Exception {

        String message = "Registration does not have a guest.";

        when(customFieldAnswerService.saveGuestAnswers(
                eq("trip123"), eq(1001), anyList()))
                .thenThrow(new IllegalStateException(message));

        mockMvc.perform(put(GUEST_URL)
                .contentType("application/json")
                .content("[]"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(message));
    }

    @Test
    void returnsConflictWhenRegistrationChangesConcurrently()
            throws Exception {

        String message = "Registration changed concurrently. Please retry.";

        when(customFieldAnswerService.saveTravelerAnswers(
                eq("trip123"), eq(1001), anyList()))
                .thenThrow(new IllegalStateException(message));

        mockMvc.perform(put(TRAVELER_URL)
                .contentType("application/json")
                .content("[]"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(message));
    }

    @Test
    void rejectsObjectInsteadOfAnswerArray() throws Exception {

        mockMvc.perform(put(TRAVELER_URL)
                .contentType("application/json")
                .content("""
                        {
                            "customFieldId": "text-1",
                            "answers": ["Hello"]
                        }
                        """))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(customFieldAnswerService);
    }

    @Test
    void rejectsMissingRequestBody() throws Exception {

        mockMvc.perform(put(TRAVELER_URL)
                .contentType("application/json"))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(customFieldAnswerService);
    }

    @Test
    void rejectsInvalidTravelerNumber() throws Exception {

        mockMvc.perform(put(
                "/api/trips/trip123/registrations/abc/custom-field-answers")
                .contentType("application/json")
                .content("[]"))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(customFieldAnswerService);
    }
}