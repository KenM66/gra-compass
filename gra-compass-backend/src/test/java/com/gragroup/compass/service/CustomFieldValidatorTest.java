package com.gragroup.compass.service;

import com.gragroup.compass.model.customfield.*;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class CustomFieldValidatorTest {

    private final CustomFieldValidator validator = new CustomFieldValidator();

    private TextField textField() {

        TextField field = new TextField();
        field.setQuestion("What is your preferred name?");
        field.setMaxLength(100);

        return field;
    }

    private RadioField radioField() {

        RadioField field = new RadioField();
        field.setQuestion("What is your shirt size?");
        field.setOptions(List.of(
                option("Small"),
                option("Medium"),
                option("Large")));

        return field;
    }

    private CheckboxField checkboxField() {

        CheckboxField field = new CheckboxField();
        field.setQuestion("Which gifts would you prefer?");
        field.setOptions(List.of(
                option("Hat"),
                option("Shirt")));

        return field;
    }

    private FieldOption option(String label) {

        FieldOption option = new FieldOption();
        option.setLabel(label);

        return option;
    }

    @Test
    void acceptsValidTextField() {

        assertDoesNotThrow(() -> validator.validate(textField()));
    }

    @Test
    void acceptsValidRadioField() {

        assertDoesNotThrow(() -> validator.validate(radioField()));
    }

    @Test
    void acceptsValidCheckboxField() {

        assertDoesNotThrow(() -> validator.validate(checkboxField()));
    }

    @Test
    void rejectsNullField() {

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(null));
    }

    @Test
    void rejectsNullQuestion() {

        TextField field = textField();
        field.setQuestion(null);

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(field));
    }

    @Test
    void rejectsBlankQuestion() {

        TextField field = textField();
        field.setQuestion("   ");

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(field));
    }

    @Test
    void rejectsQuestionExceedingMaximumLength() {

        TextField field = textField();
        field.setQuestion("A".repeat(501));

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(field));
    }

    @Test
    void acceptsQuestionAtMaximumLength() {

        TextField field = textField();
        field.setQuestion("A".repeat(500));

        assertDoesNotThrow(() -> validator.validate(field));
    }

    @Test
    void rejectsZeroTextMaximumLength() {

        TextField field = textField();
        field.setMaxLength(0);

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(field));
    }

    @Test
    void rejectsNegativeTextMaximumLength() {

        TextField field = textField();
        field.setMaxLength(-1);

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(field));
    }

    @Test
    void rejectsExcessiveTextMaximumLength() {

        TextField field = textField();
        field.setMaxLength(5001);

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(field));
    }

    @Test
    void acceptsTextMaximumLengthBoundaries() {

        TextField field = textField();

        field.setMaxLength(1);

        assertDoesNotThrow(() -> validator.validate(field));

        field.setMaxLength(5000);

        assertDoesNotThrow(() -> validator.validate(field));
    }

    @Test
    void rejectsNullOptions() {

        RadioField field = radioField();
        field.setOptions(null);

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(field));
    }

    @Test
    void rejectsEmptyOptions() {

        RadioField field = radioField();
        field.setOptions(List.of());

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(field));
    }

    @Test
    void rejectsSingleRadioOption() {

        RadioField field = radioField();
        field.setOptions(List.of(option("Yes")));

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(field));
    }

    @Test
    void rejectsSingleCheckboxOption() {

        CheckboxField field = checkboxField();
        field.setOptions(List.of(option("Hat")));

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(field));
    }

    @Test
    void rejectsTooManyOptions() {

        RadioField field = radioField();

        field.setOptions(
                java.util.stream.IntStream.range(0, 101)
                        .mapToObj(i -> option("Option " + i))
                        .toList());

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(field));
    }

    @Test
    void acceptsMaximumNumberOfOptions() {

        RadioField field = radioField();

        field.setOptions(
                java.util.stream.IntStream.range(0, 100)
                        .mapToObj(i -> option("Option " + i))
                        .toList());

        assertDoesNotThrow(() -> validator.validate(field));
    }

    @Test
    void rejectsNullOption() {

        RadioField field = radioField();

        field.setOptions(java.util.Arrays.asList(
                option("Yes"), null));

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(field));
    }

    @Test
    void rejectsNullOptionLabel() {

        RadioField field = radioField();

        field.setOptions(List.of(
                option("Yes"),
                option(null)));

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(field));
    }

    @Test
    void rejectsBlankOptionLabel() {

        RadioField field = radioField();

        field.setOptions(List.of(
                option("Yes"),
                option("   ")));

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(field));
    }

    @Test
    void rejectsExcessiveOptionLabelLength() {

        RadioField field = radioField();

        field.setOptions(List.of(
                option("Yes"),
                option("A".repeat(256))));

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(field));
    }

    @Test
    void acceptsMaximumOptionLabelLength() {

        RadioField field = radioField();

        field.setOptions(List.of(
                option("Yes"),
                option("A".repeat(255))));

        assertDoesNotThrow(() -> validator.validate(field));
    }

    @Test
    void rejectsDuplicateOptionLabels() {

        RadioField field = radioField();

        field.setOptions(List.of(
                option("Yes"),
                option("Yes")));

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(field));
    }

    @Test
    void rejectsDuplicateLabelsIgnoringCaseAndWhitespace() {

        CheckboxField field = checkboxField();

        field.setOptions(List.of(
                option("Medium"),
                option(" medium ")));

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(field));
    }

    @Test
    void defaultsScopeToBoth() {

        assertEquals(
                CustomFieldScope.BOTH,
                textField().getScope());
    }

    @Test
    void acceptsRegistrationOnlyScope() {

        RadioField field = radioField();
        field.setScope(CustomFieldScope.REGISTRATION_ONLY);

        assertDoesNotThrow(() -> validator.validate(field));
    }

    @Test
    void rejectsNullScope() {

        TextField field = textField();
        field.setScope(null);

        assertThrows(IllegalArgumentException.class,
                () -> validator.validate(field));
    }
}