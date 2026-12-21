package com.gragroup.compass.service;

import com.gragroup.compass.model.customfield.CustomField;
import com.gragroup.compass.model.customfield.TextField;
import com.gragroup.compass.model.customfield.RadioField;
import com.gragroup.compass.model.customfield.CheckboxField;
import com.gragroup.compass.model.customfield.FieldOption;

import org.springframework.stereotype.Component;

import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Component
public class CustomFieldValidator {

        private static final int MAX_QUESTION_LENGTH = 500;
        private static final int MAX_OPTION_LENGTH = 255;
        private static final int MAX_TEXT_LENGTH = 5000;
        private static final int MAX_OPTIONS = 100;

        public void validate(CustomField field) {

                if (field == null) {
                        throw new IllegalArgumentException(
                                        "Custom field is required.");
                }

                if (field.getQuestion() == null
                                || field.getQuestion().isBlank()) {

                        throw new IllegalArgumentException(
                                        "Question is required.");
                }

                if (field.getQuestion().length() > MAX_QUESTION_LENGTH) {
                        throw new IllegalArgumentException(
                                        "Question cannot exceed 500 characters.");
                }

                if (field.getScope() == null) {

                        throw new IllegalArgumentException(
                                        "Custom field scope is required.");
                }

                switch (field) {

                        case TextField textField ->
                                validateTextField(textField);

                        case RadioField radioField ->
                                validateOptions(radioField.getOptions());

                        case CheckboxField checkboxField ->
                                validateOptions(checkboxField.getOptions());

                        default -> throw new IllegalArgumentException(
                                        "Unsupported custom field type.");
                }
        }

        private void validateTextField(TextField field) {

                if (field.getMaxLength() < 1
                                || field.getMaxLength() > MAX_TEXT_LENGTH) {

                        throw new IllegalArgumentException(
                                        "Text maximum length must be between 1 and 5000.");
                }
        }

        private void validateOptions(List<FieldOption> options) {

                if (options == null || options.size() < 2) {

                        throw new IllegalArgumentException(
                                        "At least two options are required.");
                }

                if (options.size() > MAX_OPTIONS) {

                        throw new IllegalArgumentException(
                                        "A custom field cannot exceed 100 options.");
                }

                Set<String> labels = new HashSet<>();

                for (FieldOption option : options) {

                        if (option == null
                                        || option.getLabel() == null
                                        || option.getLabel().isBlank()) {

                                throw new IllegalArgumentException(
                                                "Option labels are required.");
                        }

                        if (option.getLabel().length() > MAX_OPTION_LENGTH) {

                                throw new IllegalArgumentException(
                                                "Option labels cannot exceed 255 characters.");
                        }

                        String normalizedLabel = option.getLabel()
                                        .strip()
                                        .toLowerCase(Locale.ROOT);

                        if (!labels.add(normalizedLabel)) {

                                throw new IllegalArgumentException(
                                                "Duplicate option labels are not allowed.");
                        }
                }
        }
}