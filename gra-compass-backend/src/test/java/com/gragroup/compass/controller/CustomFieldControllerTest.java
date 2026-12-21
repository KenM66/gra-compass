package com.gragroup.compass.controller;

import com.gragroup.compass.model.customfield.*;
import com.gragroup.compass.service.CustomFieldService;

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

@WebMvcTest(CustomFieldController.class)
class CustomFieldControllerTest {

    private static final String BASE_URL = "/api/trips/trip123/custom-fields";

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private CustomFieldService customFieldService;

    private TextField textField() {

        TextField field = new TextField();
        field.setId("text-1");
        field.setQuestion("Additional information?");
        field.setMaxLength(100);

        return field;
    }

    private RadioField radioField() {

        RadioField field = new RadioField();
        field.setId("radio-1");
        field.setQuestion("Shirt size?");

        field.setOptions(List.of(
                option("small", "Small"),
                option("medium", "Medium")));

        return field;
    }

    private CheckboxField checkboxField() {

        CheckboxField field = new CheckboxField();
        field.setId("checkbox-1");
        field.setQuestion("Preferred gifts?");

        field.setOptions(List.of(
                option("hat", "Hat"),
                option("shirt", "Shirt")));

        return field;
    }

    private FieldOption option(String id, String label) {

        FieldOption option = new FieldOption();
        option.setId(id);
        option.setLabel(label);

        return option;
    }

    @Test
    void retrievesEmptyCustomFieldList() throws Exception {

        when(customFieldService.getCustomFields("trip123"))
                .thenReturn(List.of());

        mockMvc.perform(get(BASE_URL))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void retrievesAllPolymorphicFieldTypes() throws Exception {

        when(customFieldService.getCustomFields("trip123"))
                .thenReturn(List.of(
                        textField(),
                        radioField(),
                        checkboxField()));

        mockMvc.perform(get(BASE_URL))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[0].id").value("text-1"))
                .andExpect(jsonPath("$[0].type").value("TEXT"))
                .andExpect(jsonPath("$[0].maxLength").value(100))
                .andExpect(jsonPath("$[0].scope").value("BOTH"))
                .andExpect(jsonPath("$[1].type").value("RADIO"))
                .andExpect(jsonPath("$[1].options[0].id")
                        .value("small"))
                .andExpect(jsonPath("$[2].type").value("CHECKBOX"))
                .andExpect(jsonPath("$[2].options[1].label")
                        .value("Shirt"));
    }

    @Test
    void returnsNotFoundForMissingTrip() throws Exception {

        when(customFieldService.getCustomFields("trip123"))
                .thenThrow(new NoSuchElementException(
                        "Trip not found."));

        mockMvc.perform(get(BASE_URL))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message")
                        .value("Trip not found."));
    }

    @Test
    void createsTextField() throws Exception {

        when(customFieldService.createCustomField(
                eq("trip123"), any(CustomField.class)))
                .thenAnswer(invocation -> {

                    TextField field = assertInstanceOf(
                            TextField.class,
                            invocation.getArgument(1));

                    assertEquals(
                            "Additional information?",
                            field.getQuestion());

                    assertEquals(100, field.getMaxLength());
                    assertTrue(field.isRequired());

                    assertEquals(
                            CustomFieldScope.REGISTRATION_ONLY,
                            field.getScope());

                    field.setId("text-1");

                    return field;
                });

        mockMvc.perform(post(BASE_URL)
                .contentType("application/json")
                .content("""
                        {
                            "type": "TEXT",
                            "question": "Additional information?",
                            "required": true,
                            "scope": "REGISTRATION_ONLY",
                            "maxLength": 100
                        }
                        """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value("text-1"))
                .andExpect(jsonPath("$.type").value("TEXT"))
                .andExpect(jsonPath("$.required").value(true))
                .andExpect(jsonPath("$.scope")
                        .value("REGISTRATION_ONLY"))
                .andExpect(jsonPath("$.maxLength").value(100));
    }

    @Test
    void createsRadioField() throws Exception {

        when(customFieldService.createCustomField(
                eq("trip123"), any(CustomField.class)))
                .thenAnswer(invocation -> {

                    RadioField field = assertInstanceOf(
                            RadioField.class,
                            invocation.getArgument(1));

                    assertEquals(2, field.getOptions().size());

                    assertEquals(
                            "Small",
                            field.getOptions().getFirst().getLabel());

                    assertEquals(
                            CustomFieldScope.BOTH,
                            field.getScope());

                    return radioField();
                });

        mockMvc.perform(post(BASE_URL)
                .contentType("application/json")
                .content("""
                        {
                            "type": "RADIO",
                            "question": "Shirt size?",
                            "options": [
                                {"label": "Small"},
                                {"label": "Medium"}
                            ]
                        }
                        """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.type").value("RADIO"))
                .andExpect(jsonPath("$.options[0].id")
                        .value("small"))
                .andExpect(jsonPath("$.options[1].id")
                        .value("medium"));
    }

    @Test
    void createsCheckboxField() throws Exception {

        when(customFieldService.createCustomField(
                eq("trip123"), any(CustomField.class)))
                .thenAnswer(invocation -> {

                    CheckboxField field = assertInstanceOf(
                            CheckboxField.class,
                            invocation.getArgument(1));

                    assertEquals(2, field.getOptions().size());

                    assertEquals(
                            "Hat",
                            field.getOptions().getFirst().getLabel());

                    return checkboxField();
                });

        mockMvc.perform(post(BASE_URL)
                .contentType("application/json")
                .content("""
                        {
                            "type": "CHECKBOX",
                            "question": "Preferred gifts?",
                            "options": [
                                {"label": "Hat"},
                                {"label": "Shirt"}
                            ]
                        }
                        """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.type").value("CHECKBOX"))
                .andExpect(jsonPath("$.options.length()").value(2));
    }

    @Test
    void rejectsUnknownFieldType() throws Exception {

        mockMvc.perform(post(BASE_URL)
                .contentType("application/json")
                .content("""
                        {
                            "type": "UNKNOWN",
                            "question": "Question?"
                        }
                        """))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(customFieldService);
    }

    @Test
    void rejectsMissingFieldType() throws Exception {

        mockMvc.perform(post(BASE_URL)
                .contentType("application/json")
                .content("""
                        {
                            "question": "Question?"
                        }
                        """))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(customFieldService);
    }

    @Test
    void rejectsUnknownScope() throws Exception {

        mockMvc.perform(post(BASE_URL)
                .contentType("application/json")
                .content("""
                        {
                            "type": "TEXT",
                            "question": "Question?",
                            "scope": "GUEST_ONLY"
                        }
                        """))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(customFieldService);
    }

    @Test
    void returnsBadRequestForInvalidField() throws Exception {

        when(customFieldService.createCustomField(
                eq("trip123"), any(CustomField.class)))
                .thenThrow(new IllegalArgumentException(
                        "Question is required."));

        mockMvc.perform(post(BASE_URL)
                .contentType("application/json")
                .content("""
                        {
                            "type": "TEXT",
                            "question": ""
                        }
                        """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message")
                        .value("Question is required."));
    }

    @Test
    void updatesCustomField() throws Exception {

        when(customFieldService.updateCustomField(
                eq("trip123"),
                eq("radio-1"),
                any(CustomField.class)))
                .thenAnswer(invocation -> {

                    RadioField field = assertInstanceOf(
                            RadioField.class,
                            invocation.getArgument(2));

                    assertEquals(
                            "small",
                            field.getOptions().getFirst().getId());

                    assertEquals(
                            "Adult Small",
                            field.getOptions().getFirst().getLabel());

                    field.setId("radio-1");

                    return field;
                });

        mockMvc.perform(put(BASE_URL + "/radio-1")
                .contentType("application/json")
                .content("""
                        {
                            "type": "RADIO",
                            "question": "Updated shirt size?",
                            "options": [
                                {
                                    "id": "small",
                                    "label": "Adult Small"
                                },
                                {
                                    "id": "medium",
                                    "label": "Medium"
                                }
                            ]
                        }
                        """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value("radio-1"))
                .andExpect(jsonPath("$.type").value("RADIO"))
                .andExpect(jsonPath("$.question")
                        .value("Updated shirt size?"))
                .andExpect(jsonPath("$.options[0].id")
                        .value("small"))
                .andExpect(jsonPath("$.options[0].label")
                        .value("Adult Small"));
    }

    @Test
    void returnsNotFoundWhenUpdatingMissingField()
            throws Exception {

        when(customFieldService.updateCustomField(
                eq("trip123"),
                eq("missing"),
                any(CustomField.class)))
                .thenThrow(new NoSuchElementException(
                        "Custom field not found."));

        mockMvc.perform(put(BASE_URL + "/missing")
                .contentType("application/json")
                .content("""
                        {
                            "type": "TEXT",
                            "question": "Question?"
                        }
                        """))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message")
                        .value("Custom field not found."));
    }

    @Test
    void returnsConflictWhenChangingAnsweredFieldType()
            throws Exception {

        String message = "Cannot change the type of a field with recorded answers.";

        when(customFieldService.updateCustomField(
                eq("trip123"),
                eq("text-1"),
                any(CustomField.class)))
                .thenThrow(new IllegalStateException(message));

        mockMvc.perform(put(BASE_URL + "/text-1")
                .contentType("application/json")
                .content("""
                        {
                            "type": "RADIO",
                            "question": "Question?",
                            "options": [
                                {"label": "Yes"},
                                {"label": "No"}
                            ]
                        }
                        """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(message));
    }

    @Test
    void deletesCustomField() throws Exception {

        mockMvc.perform(delete(BASE_URL + "/text-1"))
                .andExpect(status().isNoContent());

        verify(customFieldService)
                .deleteCustomField("trip123", "text-1");
    }

    @Test
    void returnsNotFoundWhenDeletingMissingField()
            throws Exception {

        doThrow(new NoSuchElementException(
                "Custom field not found."))
                .when(customFieldService)
                .deleteCustomField("trip123", "missing");

        mockMvc.perform(delete(BASE_URL + "/missing"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message")
                        .value("Custom field not found."));
    }

    @Test
    void returnsConflictWhenDeletingAnsweredField()
            throws Exception {

        String message = "Cannot delete a custom field with recorded answers.";

        doThrow(new IllegalStateException(message))
                .when(customFieldService)
                .deleteCustomField("trip123", "text-1");

        mockMvc.perform(delete(BASE_URL + "/text-1"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(message));
    }
}