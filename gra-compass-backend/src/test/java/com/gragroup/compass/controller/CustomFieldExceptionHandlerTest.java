package com.gragroup.compass.controller;

import com.gragroup.compass.model.customfield.CustomField;
import com.gragroup.compass.service.CustomFieldService;
import com.gragroup.compass.service.CustomFieldAnswerService;

import com.mongodb.MongoException;
import jakarta.servlet.ServletException;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.TransactionSystemException;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest({
        CustomFieldController.class,
        CustomFieldAnswerController.class
})
class CustomFieldExceptionHandlerTest {

    private static final String FIELD_URL = "/api/trips/trip123/custom-fields";

    private static final String TRAVELER_URL = "/api/trips/trip123/registrations/1001/custom-field-answers";

    private static final String GUEST_URL = "/api/trips/trip123/registrations/1001/guest/custom-field-answers";

    private static final String CONFLICT_MESSAGE = "Custom fields changed concurrently. Please retry.";

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private CustomFieldService customFieldService;

    @MockitoBean
    private CustomFieldAnswerService customFieldAnswerService;

    private DataIntegrityViolationException writeConflict() {

        return new DataIntegrityViolationException(
                "Write conflict",
                new MongoException(112, "WriteConflict"));
    }

    @Test
    void returnsConflictWhenCreatingFieldEncountersWriteConflict()
            throws Exception {

        when(customFieldService.createCustomField(
                eq("trip123"), any(CustomField.class)))
                .thenThrow(writeConflict());

        mockMvc.perform(post(FIELD_URL)
                .contentType("application/json")
                .content("""
                        {
                            "type": "TEXT",
                            "question": "Question?"
                        }
                        """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message")
                        .value(CONFLICT_MESSAGE));
    }

    @Test
    void returnsConflictWhenUpdatingFieldEncountersWriteConflict()
            throws Exception {

        when(customFieldService.updateCustomField(
                eq("trip123"),
                eq("text-1"),
                any(CustomField.class)))
                .thenThrow(writeConflict());

        mockMvc.perform(put(FIELD_URL + "/text-1")
                .contentType("application/json")
                .content("""
                        {
                            "type": "TEXT",
                            "question": "Updated question?"
                        }
                        """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message")
                        .value(CONFLICT_MESSAGE));
    }

    @Test
    void returnsConflictWhenDeletingFieldEncountersWriteConflict()
            throws Exception {

        doThrow(writeConflict())
                .when(customFieldService)
                .deleteCustomField("trip123", "text-1");

        mockMvc.perform(delete(FIELD_URL + "/text-1"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message")
                        .value(CONFLICT_MESSAGE));
    }

    @Test
    void returnsConflictWhenSavingTravelerAnswers()
            throws Exception {

        when(customFieldAnswerService.saveTravelerAnswers(
                eq("trip123"), eq(1001), anyList()))
                .thenThrow(writeConflict());

        mockMvc.perform(put(TRAVELER_URL)
                .contentType("application/json")
                .content("[]"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message")
                        .value(CONFLICT_MESSAGE));
    }

    @Test
    void returnsConflictWhenSavingGuestAnswers()
            throws Exception {

        when(customFieldAnswerService.saveGuestAnswers(
                eq("trip123"), eq(1001), anyList()))
                .thenThrow(writeConflict());

        mockMvc.perform(put(GUEST_URL)
                .contentType("application/json")
                .content("[]"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message")
                        .value(CONFLICT_MESSAGE));
    }

    @Test
    void recognizesWriteConflictInsideTransactionException()
            throws Exception {

        TransactionSystemException exception = new TransactionSystemException(
                "Transaction failed",
                new MongoException(112, "WriteConflict"));

        when(customFieldAnswerService.saveTravelerAnswers(
                eq("trip123"), eq(1001), anyList()))
                .thenThrow(exception);

        mockMvc.perform(put(TRAVELER_URL)
                .contentType("application/json")
                .content("[]"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message")
                        .value(CONFLICT_MESSAGE));
    }

    @Test
    void recognizesDeeplyNestedWriteConflict()
            throws Exception {

        TransactionSystemException exception = new TransactionSystemException(
                "Transaction failed",
                writeConflict());

        when(customFieldAnswerService.saveGuestAnswers(
                eq("trip123"), eq(1001), anyList()))
                .thenThrow(exception);

        mockMvc.perform(put(GUEST_URL)
                .contentType("application/json")
                .content("[]"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message")
                        .value(CONFLICT_MESSAGE));
    }

    @Test
    void doesNotMisclassifyUnrelatedDatabaseFailure()
            throws Exception {

        DataIntegrityViolationException databaseException = new DataIntegrityViolationException(
                "Duplicate key",
                new MongoException(11000, "DuplicateKey"));

        when(customFieldAnswerService.saveTravelerAnswers(
                eq("trip123"), eq(1001), anyList()))
                .thenThrow(databaseException);

        ServletException exception = assertThrows(
                ServletException.class,
                () -> mockMvc.perform(put(TRAVELER_URL)
                        .contentType("application/json")
                        .content("[]")));

        assertSame(databaseException, exception.getCause());
    }

    @Test
    void doesNotMisclassifyUnrelatedTransactionFailure()
            throws Exception {

        TransactionSystemException transactionException = new TransactionSystemException(
                "Unrelated transaction failure");

        when(customFieldAnswerService.saveGuestAnswers(
                eq("trip123"), eq(1001), anyList()))
                .thenThrow(transactionException);

        ServletException exception = assertThrows(
                ServletException.class,
                () -> mockMvc.perform(put(GUEST_URL)
                        .contentType("application/json")
                        .content("[]")));

        assertSame(transactionException, exception.getCause());
    }
}