package com.gragroup.compass.service;

import com.gragroup.compass.model.customfield.*;

import org.springframework.stereotype.Component;

import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;

@Component
public class CustomFieldAnswerValidator {

    public void validate(
            CustomField field,
            CustomFieldAnswer answer,
            boolean guest) {

        if (field == null || answer == null) {

            throw new IllegalArgumentException(
                    "Custom field and answer are required.");
        }

        if (!Objects.equals(
                field.getId(),
                answer.getCustomFieldId())) {

            throw new IllegalArgumentException(
                    "Custom field ID does not match.");
        }

        if (guest && field.getScope() == CustomFieldScope.REGISTRATION_ONLY) {

            throw new IllegalArgumentException(
                    "This custom field does not apply to guests.");
        }

        List<String> answers = answer.getAnswers();

        if (answers == null) {

            throw new IllegalArgumentException(
                    "Answer list cannot be null.");
        }

        if (answers.isEmpty()) {
            return;
        }

        for (String value : answers) {

            if (value == null || value.isBlank()) {

                throw new IllegalArgumentException(
                        "Answer values cannot be blank.");
            }
        }

        switch (field) {

            case TextField textField ->
                validateTextAnswer(textField, answers);

            case RadioField radioField ->
                validateRadioAnswer(radioField, answers);

            case CheckboxField checkboxField ->
                validateOptions(
                        checkboxField.getOptions(),
                        answers);

            default -> throw new IllegalArgumentException(
                    "Unsupported custom field type.");
        }
    }

    private void validateTextAnswer(
            TextField field,
            List<String> answers) {

        if (answers.size() != 1) {

            throw new IllegalArgumentException(
                    "Text fields accept only one answer.");
        }

        if (answers.getFirst().length() > field.getMaxLength()) {

            throw new IllegalArgumentException(
                    "Answer exceeds the maximum text length.");
        }
    }

    private void validateRadioAnswer(
            RadioField field,
            List<String> answers) {

        if (answers.size() != 1) {

            throw new IllegalArgumentException(
                    "Radio fields accept only one answer.");
        }

        validateOptions(field.getOptions(), answers);
    }

    private void validateOptions(
            List<FieldOption> options,
            List<String> answers) {

        Set<String> validOptionIds = new HashSet<>();

        for (FieldOption option : options) {
            validOptionIds.add(option.getId());
        }

        Set<String> selectedOptionIds = new HashSet<>();

        for (String answer : answers) {

            if (!validOptionIds.contains(answer)) {

                throw new IllegalArgumentException(
                        "Invalid custom field option.");
            }

            if (!selectedOptionIds.add(answer)) {

                throw new IllegalArgumentException(
                        "Duplicate option selections are not allowed.");
            }
        }
    }
}