package com.gragroup.compass.service;

import com.gragroup.compass.model.customfield.*;

import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class CustomFieldAnswerValidatorTest {

    private final CustomFieldAnswerValidator validator = new CustomFieldAnswerValidator();

    private TextField textField() {

        TextField field = new TextField();
        field.setId("text-1");
        field.setQuestion("Preferred name?");
        field.setMaxLength(10);

        return field;
    }

    private RadioField radioField() {

        RadioField field = new RadioField();
        field.setId("radio-1");
        field.setQuestion("Shirt size?");

        field.setOptions(List.of(
                option("small", "Small"),
                option("medium", "Medium"),
                option("large", "Large")));

        return field;
    }

    private CheckboxField checkboxField() {

        CheckboxField field = new CheckboxField();
        field.setId("checkbox-1");
        field.setQuestion("Preferred gifts?");

        field.setOptions(List.of(
                option("hat", "Hat"),
                option("shirt", "Shirt"),
                option("bag", "Bag")));

        return field;
    }

    private FieldOption option(String id, String label) {

        FieldOption option = new FieldOption();
        option.setId(id);
        option.setLabel(label);

        return option;
    }

    private CustomFieldAnswer answer(
            String fieldId,
            String... values) {

        CustomFieldAnswer answer = new CustomFieldAnswer();
        answer.setCustomFieldId(fieldId);
        answer.setAnswers(Arrays.asList(values));

        return answer;
    }

    @Test
    void acceptsValidTextAnswer() {

        assertDoesNotThrow(() -> validator.validate(
                textField(),
                answer("text-1", "Kenneth"),
                false));
    }

    @Test
    void acceptsTextAtMaximumLength() {

        assertDoesNotThrow(() -> validator.validate(
                textField(),
                answer("text-1", "A".repeat(10)),
                false));
    }

    @Test
    void rejectsTextExceedingMaximumLength() {

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(
                        textField(),
                        answer("text-1", "A".repeat(11)),
                        false));
    }

    @Test
    void rejectsMultipleTextAnswers() {

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(
                        textField(),
                        answer("text-1", "Ken", "Kenneth"),
                        false));
    }

    @Test
    void acceptsValidRadioAnswer() {

        assertDoesNotThrow(() -> validator.validate(
                radioField(),
                answer("radio-1", "medium"),
                false));
    }

    @Test
    void rejectsMultipleRadioAnswers() {

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(
                        radioField(),
                        answer("radio-1", "small", "medium"),
                        false));
    }

    @Test
    void rejectsUnknownRadioOption() {

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(
                        radioField(),
                        answer("radio-1", "unknown"),
                        false));
    }

    @Test
    void rejectsRadioLabelInsteadOfOptionId() {

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(
                        radioField(),
                        answer("radio-1", "Medium"),
                        false));
    }

    @Test
    void acceptsSingleCheckboxSelection() {

        assertDoesNotThrow(() -> validator.validate(
                checkboxField(),
                answer("checkbox-1", "hat"),
                false));
    }

    @Test
    void acceptsMultipleCheckboxSelections() {

        assertDoesNotThrow(() -> validator.validate(
                checkboxField(),
                answer("checkbox-1", "hat", "shirt"),
                false));
    }

    @Test
    void acceptsAllCheckboxSelections() {

        assertDoesNotThrow(() -> validator.validate(
                checkboxField(),
                answer("checkbox-1",
                        "hat", "shirt", "bag"),
                false));
    }

    @Test
    void rejectsUnknownCheckboxOption() {

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(
                        checkboxField(),
                        answer("checkbox-1", "hat", "unknown"),
                        false));
    }

    @Test
    void rejectsDuplicateCheckboxSelections() {

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(
                        checkboxField(),
                        answer("checkbox-1", "hat", "hat"),
                        false));
    }

    @Test
    void rejectsNullField() {

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(
                        null,
                        answer("text-1", "Ken"),
                        false));
    }

    @Test
    void rejectsNullAnswer() {

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(
                        textField(),
                        null,
                        false));
    }

    @Test
    void rejectsMismatchedFieldId() {

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(
                        textField(),
                        answer("different-id", "Ken"),
                        false));
    }

    @Test
    void rejectsNullAnswerList() {

        CustomFieldAnswer answer = answer("text-1", "Ken");

        answer.setAnswers(null);

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(
                        textField(),
                        answer,
                        false));
    }

    @Test
    void rejectsNullAnswerValue() {

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(
                        textField(),
                        answer("text-1", (String) null),
                        false));
    }

    @Test
    void rejectsEmptyStringAnswer() {

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(
                        textField(),
                        answer("text-1", ""),
                        false));
    }

    @Test
    void rejectsWhitespaceAnswer() {

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(
                        textField(),
                        answer("text-1", "   "),
                        false));
    }

    @Test
    void acceptsEmptyTextAnswerList() {

        assertDoesNotThrow(() -> validator.validate(
                textField(),
                answer("text-1"),
                false));
    }

    @Test
    void acceptsEmptyRadioAnswerList() {

        assertDoesNotThrow(() -> validator.validate(
                radioField(),
                answer("radio-1"),
                false));
    }

    @Test
    void acceptsEmptyCheckboxAnswerList() {

        assertDoesNotThrow(() -> validator.validate(
                checkboxField(),
                answer("checkbox-1"),
                false));
    }

    @Test
    void acceptsUnansweredRequiredFieldForAdmin() {

        TextField field = textField();
        field.setRequired(true);

        assertDoesNotThrow(() -> validator.validate(
                field,
                answer("text-1"),
                false));
    }

    @Test
    void acceptsPrimaryTravelerAnswerForRegistrationOnlyField() {

        RadioField field = radioField();
        field.setScope(CustomFieldScope.REGISTRATION_ONLY);

        assertDoesNotThrow(() -> validator.validate(
                field,
                answer("radio-1", "medium"),
                false));
    }

    @Test
    void rejectsGuestAnswerForRegistrationOnlyField() {

        RadioField field = radioField();
        field.setScope(CustomFieldScope.REGISTRATION_ONLY);

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(
                        field,
                        answer("radio-1", "medium"),
                        true));
    }

    @Test
    void rejectsEmptyGuestAnswerForRegistrationOnlyField() {

        RadioField field = radioField();
        field.setScope(CustomFieldScope.REGISTRATION_ONLY);

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(
                        field,
                        answer("radio-1"),
                        true));
    }

    @Test
    void acceptsGuestAnswerForBothScope() {

        RadioField field = radioField();
        field.setScope(CustomFieldScope.BOTH);

        assertDoesNotThrow(() -> validator.validate(
                field,
                answer("radio-1", "medium"),
                true));
    }

    @Test
    void acceptsPrimaryTravelerAnswerForBothScope() {

        RadioField field = radioField();
        field.setScope(CustomFieldScope.BOTH);

        assertDoesNotThrow(() -> validator.validate(
                field,
                answer("radio-1", "medium"),
                false));
    }
}