package com.gragroup.compass.service;

import com.gragroup.compass.model.Trip;
import com.gragroup.compass.model.customfield.CustomField;
import com.gragroup.compass.model.customfield.FieldOption;
import com.gragroup.compass.model.customfield.RadioField;
import com.gragroup.compass.model.customfield.CheckboxField;
import com.gragroup.compass.repository.TripRepository;

import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.UUID;

import com.gragroup.compass.model.Registration;
import com.gragroup.compass.model.customfield.CustomFieldAnswer;
import com.gragroup.compass.model.customfield.TextField;
import com.gragroup.compass.repository.RegistrationRepository;
import com.gragroup.compass.model.customfield.CustomFieldScope;

import java.util.HashSet;
import java.util.Objects;
import java.util.Set;

@Service
public class CustomFieldService {

    private final TripRepository tripRepository;
    private final RegistrationRepository registrationRepository;
    private final MongoTemplate mongoTemplate;
    private final CustomFieldValidator customFieldValidator;

    public CustomFieldService(
            TripRepository tripRepository,
            MongoTemplate mongoTemplate,
            CustomFieldValidator customFieldValidator,
            RegistrationRepository registrationRepository) {

        this.tripRepository = tripRepository;
        this.mongoTemplate = mongoTemplate;
        this.customFieldValidator = customFieldValidator;
        this.registrationRepository = registrationRepository;
    }

    public List<CustomField> getCustomFields(String tripId) {

        Trip trip = getRequiredTrip(tripId);

        return trip.getCustomFields() == null
                ? new ArrayList<>()
                : new ArrayList<>(trip.getCustomFields());
    }

    @Transactional
    public CustomField createCustomField(
            String tripId,
            CustomField field) {

        customFieldValidator.validate(field);

        List<CustomField> fields = getCustomFields(tripId);

        field.setId(UUID.randomUUID().toString());

        field.setQuestion(field.getQuestion().strip());

        assignNewOptionIds(field);

        fields.add(field);

        saveCustomFields(tripId, fields);

        return field;
    }

    @Transactional
    public CustomField updateCustomField(
            String tripId,
            String fieldId,
            CustomField updatedField) {

        customFieldValidator.validate(updatedField);

        List<CustomField> fields = getCustomFields(tripId);

        int index = findFieldIndex(fields, fieldId);

        CustomField existingField = fields.get(index);

        List<String> recordedAnswers = getRecordedAnswers(tripId, fieldId);

        boolean typeChanged = !existingField.getClass()
                .equals(updatedField.getClass());

        if (typeChanged && !recordedAnswers.isEmpty()) {

            throw new IllegalStateException(
                    "Cannot change the type of a field "
                            + "with recorded answers.");
        }

        if (updatedField.getScope() == CustomFieldScope.REGISTRATION_ONLY
                && hasRecordedGuestAnswers(tripId, fieldId)) {

            throw new IllegalStateException(
                    "Cannot restrict a custom field to registrations "
                            + "when guest answers exist.");
        }

        updatedField.setId(fieldId);

        updatedField.setQuestion(
                updatedField.getQuestion().strip());

        if (typeChanged) {

            assignNewOptionIds(updatedField);

        } else if (updatedField instanceof TextField textField) {

            boolean exceedsMaximum = recordedAnswers
                    .stream()
                    .anyMatch(answer -> answer.length() > textField.getMaxLength());

            if (exceedsMaximum) {

                throw new IllegalStateException(
                        "Maximum length cannot be shorter "
                                + "than an existing answer.");
            }

        } else {

            prepareUpdatedOptions(
                    existingField,
                    updatedField,
                    recordedAnswers);
        }

        fields.set(index, updatedField);

        saveCustomFields(tripId, fields);

        return updatedField;
    }

    @Transactional
    public void deleteCustomField(
            String tripId,
            String fieldId) {

        List<CustomField> fields = getCustomFields(tripId);

        int index = findFieldIndex(fields, fieldId);

        if (!getRecordedAnswers(tripId, fieldId).isEmpty()) {

            throw new IllegalStateException(
                    "Cannot delete a custom field "
                            + "with recorded answers.");
        }

        fields.remove(index);

        saveCustomFields(tripId, fields);
    }

    private List<String> getRecordedAnswers(
            String tripId,
            String fieldId) {

        List<String> answers = new ArrayList<>();

        for (Registration registration : registrationRepository.findByTripId(tripId)) {

            collectAnswers(
                    registration.getCustomFieldAnswers(),
                    fieldId,
                    answers);

            if (registration.getGuest() != null) {

                collectAnswers(
                        registration.getGuest().getCustomFieldAnswers(),
                        fieldId,
                        answers);
            }
        }

        return answers;
    }

    private boolean hasRecordedGuestAnswers(
            String tripId,
            String fieldId) {

        List<String> answers = new ArrayList<>();

        for (Registration registration : registrationRepository.findByTripId(tripId)) {

            if (registration.getGuest() != null) {

                collectAnswers(
                        registration.getGuest().getCustomFieldAnswers(),
                        fieldId,
                        answers);

                if (!answers.isEmpty()) {
                    return true;
                }
            }
        }

        return false;
    }

    private void collectAnswers(
            List<CustomFieldAnswer> customFieldAnswers,
            String fieldId,
            List<String> answers) {

        if (customFieldAnswers == null) {
            return;
        }

        for (CustomFieldAnswer answer : customFieldAnswers) {

            if (answer != null
                    && Objects.equals(
                            fieldId,
                            answer.getCustomFieldId())
                    && answer.getAnswers() != null) {

                answer.getAnswers()
                        .stream()
                        .filter(Objects::nonNull)
                        .filter(value -> !value.isBlank())
                        .forEach(answers::add);
            }
        }
    }

    private int findFieldIndex(
            List<CustomField> fields,
            String fieldId) {

        for (int index = 0; index < fields.size(); index++) {

            if (Objects.equals(
                    fields.get(index).getId(),
                    fieldId)) {

                return index;
            }
        }

        throw new NoSuchElementException(
                "Custom field not found.");
    }

    private void prepareUpdatedOptions(
            CustomField existingField,
            CustomField updatedField,
            List<String> recordedAnswers) {

        Set<String> existingOptionIds = new HashSet<>();

        for (FieldOption option : getOptions(existingField)) {
            existingOptionIds.add(option.getId());
        }

        Set<String> updatedOptionIds = new HashSet<>();

        for (FieldOption option : getOptions(updatedField)) {

            String optionId = option.getId();

            if (optionId == null || optionId.isBlank()) {

                optionId = UUID.randomUUID().toString();

                option.setId(optionId);

            } else if (!existingOptionIds.contains(optionId)) {

                throw new IllegalArgumentException(
                        "Unknown custom field option ID.");
            }

            if (!updatedOptionIds.add(optionId)) {

                throw new IllegalArgumentException(
                        "Duplicate custom field option ID.");
            }

            option.setLabel(option.getLabel().strip());
        }

        if (!updatedOptionIds.containsAll(recordedAnswers)) {

            throw new IllegalStateException(
                    "Cannot remove an option with recorded answers.");
        }
    }

    private Trip getRequiredTrip(String tripId) {

        return tripRepository.findById(tripId)
                .orElseThrow(() -> new NoSuchElementException("Trip not found."));
    }

    private List<FieldOption> getOptions(CustomField field) {

        return switch (field) {

            case RadioField radioField ->
                radioField.getOptions();

            case CheckboxField checkboxField ->
                checkboxField.getOptions();

            default -> List.of();
        };
    }

    private void assignNewOptionIds(CustomField field) {

        for (FieldOption option : getOptions(field)) {

            option.setId(UUID.randomUUID().toString());

            option.setLabel(option.getLabel().strip());
        }
    }

    private void saveCustomFields(
            String tripId,
            List<CustomField> fields) {

        Query query = Query.query(
                Criteria.where("id").is(tripId));

        Update update = new Update()
                .set("customFields", fields)
                .inc("customFieldsRevision", 1L);

        var result = mongoTemplate.updateFirst(
                query,
                update,
                Trip.class);

        if (result.getMatchedCount() == 0) {

            throw new NoSuchElementException("Trip not found.");
        }
    }
}