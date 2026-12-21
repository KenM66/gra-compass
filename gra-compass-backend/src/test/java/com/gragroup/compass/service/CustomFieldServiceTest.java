
package com.gragroup.compass.service;

import com.gragroup.compass.model.Trip;
import com.gragroup.compass.model.Registration;
import com.gragroup.compass.model.Guest;
import com.gragroup.compass.model.customfield.*;
import com.gragroup.compass.repository.TripRepository;
import com.gragroup.compass.repository.RegistrationRepository;
import com.mongodb.client.result.UpdateResult;

import org.bson.Document;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;

import java.util.List;
import java.util.ArrayList;
import java.util.Optional;
import java.util.NoSuchElementException;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class CustomFieldServiceTest {

    private static final String TRIP_ID = "trip123";
    private static final String FIELD_ID = "field123";

    private TripRepository tripRepository;
    private RegistrationRepository registrationRepository;
    private MongoTemplate mongoTemplate;
    private CustomFieldService service;

    @BeforeEach
    void setUp() {

        tripRepository = mock(TripRepository.class);
        registrationRepository = mock(RegistrationRepository.class);
        mongoTemplate = mock(MongoTemplate.class);

        service = new CustomFieldService(
                tripRepository,
                mongoTemplate,
                new CustomFieldValidator(),
                registrationRepository);

        when(registrationRepository.findByTripId(TRIP_ID))
                .thenReturn(List.of());

        when(mongoTemplate.updateFirst(
                any(Query.class),
                any(Update.class),
                eq(Trip.class)))
                .thenReturn(
                        UpdateResult.acknowledged(1, 1L, null));
    }

    private void mockTrip(CustomField... fields) {

        Trip trip = new Trip();
        trip.setId(TRIP_ID);
        trip.setCustomFields(
                new ArrayList<>(List.of(fields)));

        when(tripRepository.findById(TRIP_ID))
                .thenReturn(Optional.of(trip));
    }

    private TextField textField() {

        TextField field = new TextField();
        field.setId(FIELD_ID);
        field.setQuestion("Additional information?");
        field.setMaxLength(100);

        return field;
    }

    private RadioField radioField() {

        RadioField field = new RadioField();
        field.setId(FIELD_ID);
        field.setQuestion("Shirt size?");

        field.setOptions(new ArrayList<>(List.of(
                option("small", "Small"),
                option("medium", "Medium"),
                option("large", "Large"))));

        return field;
    }

    private CheckboxField checkboxField() {

        CheckboxField field = new CheckboxField();
        field.setId(FIELD_ID);
        field.setQuestion("Preferred gifts?");

        field.setOptions(new ArrayList<>(List.of(
                option(null, "Hat"),
                option(null, "Shirt"))));

        return field;
    }

    private FieldOption option(String id, String label) {

        FieldOption option = new FieldOption();
        option.setId(id);
        option.setLabel(label);

        return option;
    }

    private CustomFieldAnswer answer(String... values) {

        CustomFieldAnswer answer = new CustomFieldAnswer();
        answer.setCustomFieldId(FIELD_ID);
        answer.setAnswers(List.of(values));

        return answer;
    }

    private Registration registrationWithAnswer(
            boolean guest,
            boolean active,
            String... values) {

        Registration registration = new Registration();
        registration.setTripId(TRIP_ID);
        registration.setActive(active);

        if (guest) {

            Guest travelerGuest = new Guest();
            travelerGuest.setCustomFieldAnswers(
                    List.of(answer(values)));

            registration.setBringingGuest(true);
            registration.setGuest(travelerGuest);

        } else {

            registration.setCustomFieldAnswers(
                    List.of(answer(values)));
        }

        return registration;
    }

    private void mockRecordedAnswer(
            boolean guest,
            boolean active,
            String... values) {

        when(registrationRepository.findByTripId(TRIP_ID))
                .thenReturn(List.of(
                        registrationWithAnswer(
                                guest, active, values)));
    }

    @SuppressWarnings("unchecked")
    private List<CustomField> captureSavedFields() {

        ArgumentCaptor<Query> queryCaptor = ArgumentCaptor.forClass(Query.class);

        ArgumentCaptor<Update> updateCaptor = ArgumentCaptor.forClass(Update.class);

        verify(mongoTemplate).updateFirst(
                queryCaptor.capture(),
                updateCaptor.capture(),
                eq(Trip.class));

        assertEquals(
                TRIP_ID,
                queryCaptor.getValue()
                        .getQueryObject().get("id"));

        Document update = updateCaptor.getValue().getUpdateObject();

        Document increments = update.get("$inc", Document.class);

        assertEquals(
                1L,
                increments.get("customFieldsRevision"));

        Document fields = update.get("$set", Document.class);

        assertEquals(1, fields.size());
        assertEquals(1, increments.size());

        verify(tripRepository, never())
                .save(any(Trip.class));

        return (List<CustomField>) fields.get("customFields");
    }

    // Retrieval tests

    @Test
    void retrievesExistingCustomFields() {

        mockTrip(textField());

        List<CustomField> result = service.getCustomFields(TRIP_ID);

        assertEquals(1, result.size());
        assertEquals(FIELD_ID, result.getFirst().getId());

        verifyNoInteractions(mongoTemplate);
    }

    @Test
    void retrievesEmptyCustomFields() {

        mockTrip();

        assertTrue(
                service.getCustomFields(TRIP_ID).isEmpty());
    }

    @Test
    void handlesLegacyNullCustomFields() {

        Trip trip = new Trip();
        trip.setId(TRIP_ID);
        trip.setCustomFields(null);

        when(tripRepository.findById(TRIP_ID))
                .thenReturn(Optional.of(trip));

        assertTrue(
                service.getCustomFields(TRIP_ID).isEmpty());
    }

    @Test
    void rejectsMissingTrip() {

        when(tripRepository.findById(TRIP_ID))
                .thenReturn(Optional.empty());

        assertThrows(
                NoSuchElementException.class,
                () -> service.getCustomFields(TRIP_ID));

        verifyNoInteractions(mongoTemplate);
    }

    // Creation tests

    @Test
    void createsTextFieldWithGeneratedId() {

        mockTrip();

        TextField field = textField();
        field.setQuestion("  Additional information?  ");

        CustomField result = service.createCustomField(TRIP_ID, field);

        assertNotNull(result.getId());
        assertNotEquals(FIELD_ID, result.getId());

        assertEquals(
                "Additional information?",
                result.getQuestion());

        List<CustomField> saved = captureSavedFields();

        assertEquals(1, saved.size());
        assertSame(result, saved.getFirst());
    }

    @Test
    void createsRadioFieldWithGeneratedOptionIds() {

        mockTrip();

        RadioField result = (RadioField) service.createCustomField(
                TRIP_ID, radioField());

        assertTrue(result.getOptions().stream()
                .allMatch(option -> option.getId() != null
                        && !option.getId().isBlank()));

        assertEquals(3L,
                result.getOptions().stream()
                        .map(FieldOption::getId)
                        .distinct()
                        .count());

        assertNotEquals(
                "small",
                result.getOptions().getFirst().getId());

        captureSavedFields();
    }

    @Test
    void createsCheckboxFieldWithGeneratedOptionIds() {

        mockTrip();

        CheckboxField result = (CheckboxField) service.createCustomField(
                TRIP_ID, checkboxField());

        assertNotNull(
                result.getOptions().get(0).getId());

        assertNotNull(
                result.getOptions().get(1).getId());

        assertNotEquals(
                result.getOptions().get(0).getId(),
                result.getOptions().get(1).getId());

        captureSavedFields();
    }

    @Test
    void appendsNewFieldWithoutRemovingExistingFields() {

        mockTrip(textField());

        CustomField created = service.createCustomField(
                TRIP_ID, radioField());

        List<CustomField> saved = captureSavedFields();

        assertEquals(2, saved.size());
        assertEquals(FIELD_ID, saved.getFirst().getId());
        assertSame(created, saved.getLast());
    }

    @Test
    void rejectsInvalidFieldCreation() {

        TextField field = textField();
        field.setQuestion("");

        assertThrows(
                IllegalArgumentException.class,
                () -> service.createCustomField(
                        TRIP_ID, field));

        verifyNoInteractions(mongoTemplate);
    }

    @Test
    void rejectsCreationWhenTripDisappears() {

        mockTrip();

        when(mongoTemplate.updateFirst(
                any(Query.class),
                any(Update.class),
                eq(Trip.class)))
                .thenReturn(
                        UpdateResult.acknowledged(0, 0L, null));

        assertThrows(
                NoSuchElementException.class,
                () -> service.createCustomField(
                        TRIP_ID, textField()));
    }

    // Update tests

    @Test
    void renamesQuestionWithRecordedAnswers() {

        mockTrip(textField());
        mockRecordedAnswer(false, true, "Existing answer");

        TextField updated = textField();
        updated.setQuestion("Updated question?");

        CustomField result = service.updateCustomField(
                TRIP_ID, FIELD_ID, updated);

        assertEquals(FIELD_ID, result.getId());
        assertEquals("Updated question?", result.getQuestion());

        captureSavedFields();
    }

    @Test
    void renamesSelectedOptionWithoutChangingId() {

        mockTrip(radioField());
        mockRecordedAnswer(false, true, "medium");

        RadioField updated = radioField();

        updated.getOptions().get(1)
                .setLabel("Adult Medium");

        RadioField result = (RadioField) service.updateCustomField(
                TRIP_ID, FIELD_ID, updated);

        assertEquals(
                "medium",
                result.getOptions().get(1).getId());

        assertEquals(
                "Adult Medium",
                result.getOptions().get(1).getLabel());

        captureSavedFields();
    }

    @Test
    void addsNewOptionWithGeneratedId() {

        mockTrip(radioField());

        RadioField updated = radioField();

        updated.getOptions().add(
                option(null, "Extra Large"));

        RadioField result = (RadioField) service.updateCustomField(
                TRIP_ID, FIELD_ID, updated);

        assertEquals(4, result.getOptions().size());

        assertNotNull(
                result.getOptions().getLast().getId());

        assertEquals(
                "medium",
                result.getOptions().get(1).getId());

        captureSavedFields();
    }

    @Test
    void removesUnselectedOption() {

        mockTrip(radioField());
        mockRecordedAnswer(false, true, "medium");

        RadioField updated = radioField();
        updated.getOptions().removeFirst();

        RadioField result = (RadioField) service.updateCustomField(
                TRIP_ID, FIELD_ID, updated);

        assertEquals(2, result.getOptions().size());

        captureSavedFields();
    }

    @Test
    void rejectsRemovingSelectedTravelerOption() {

        mockTrip(radioField());
        mockRecordedAnswer(false, true, "medium");

        RadioField updated = radioField();
        updated.getOptions().remove(1);

        assertThrows(
                IllegalStateException.class,
                () -> service.updateCustomField(
                        TRIP_ID, FIELD_ID, updated));

        verifyNoInteractions(mongoTemplate);
    }

    @Test
    void rejectsRemovingSelectedGuestOption() {

        mockTrip(radioField());
        mockRecordedAnswer(true, true, "medium");

        RadioField updated = radioField();
        updated.getOptions().remove(1);

        assertThrows(
                IllegalStateException.class,
                () -> service.updateCustomField(
                        TRIP_ID, FIELD_ID, updated));

        verifyNoInteractions(mongoTemplate);
    }

    @Test
    void rejectsUnknownOptionId() {

        mockTrip(radioField());

        RadioField updated = radioField();

        updated.getOptions().getFirst()
                .setId("unknown");

        assertThrows(
                IllegalArgumentException.class,
                () -> service.updateCustomField(
                        TRIP_ID, FIELD_ID, updated));

        verifyNoInteractions(mongoTemplate);
    }

    @Test
    void rejectsDuplicateOptionIds() {

        mockTrip(radioField());

        RadioField updated = radioField();

        updated.getOptions().get(1)
                .setId("small");

        assertThrows(
                IllegalArgumentException.class,
                () -> service.updateCustomField(
                        TRIP_ID, FIELD_ID, updated));

        verifyNoInteractions(mongoTemplate);
    }

    @Test
    void changesUnansweredFieldType() {

        mockTrip(textField());

        CustomField result = service.updateCustomField(
                TRIP_ID, FIELD_ID, checkboxField());

        assertInstanceOf(CheckboxField.class, result);
        assertEquals(FIELD_ID, result.getId());

        captureSavedFields();
    }

    @Test
    void rejectsChangingAnsweredFieldType() {

        mockTrip(textField());
        mockRecordedAnswer(false, true, "Existing answer");

        assertThrows(
                IllegalStateException.class,
                () -> service.updateCustomField(
                        TRIP_ID, FIELD_ID, radioField()));

        verifyNoInteractions(mongoTemplate);
    }

    @Test
    void rejectsReducingMaximumBelowExistingAnswer() {

        mockTrip(textField());
        mockRecordedAnswer(false, true, "Hello");

        TextField updated = textField();
        updated.setMaxLength(4);

        assertThrows(
                IllegalStateException.class,
                () -> service.updateCustomField(
                        TRIP_ID, FIELD_ID, updated));

        verifyNoInteractions(mongoTemplate);
    }

    @Test
    void acceptsMaximumEqualToExistingAnswerLength() {

        mockTrip(textField());
        mockRecordedAnswer(false, true, "Hello");

        TextField updated = textField();
        updated.setMaxLength(5);

        TextField result = (TextField) service.updateCustomField(
                TRIP_ID, FIELD_ID, updated);

        assertEquals(5, result.getMaxLength());

        captureSavedFields();
    }

    @Test
    void acceptsIncreasingMaximumLength() {

        mockTrip(textField());
        mockRecordedAnswer(true, true, "Hello");

        TextField updated = textField();
        updated.setMaxLength(200);

        TextField result = (TextField) service.updateCustomField(
                TRIP_ID, FIELD_ID, updated);

        assertEquals(200, result.getMaxLength());

        captureSavedFields();
    }

    @Test
    void changesRequiredStatusWithExistingAnswers() {

        mockTrip(textField());
        mockRecordedAnswer(false, true, "Hello");

        TextField updated = textField();
        updated.setRequired(true);

        CustomField result = service.updateCustomField(
                TRIP_ID, FIELD_ID, updated);

        assertTrue(result.isRequired());

        captureSavedFields();
    }

    @Test
    void rejectsUpdatingMissingField() {

        mockTrip();

        assertThrows(
                NoSuchElementException.class,
                () -> service.updateCustomField(
                        TRIP_ID, FIELD_ID, textField()));

        verifyNoInteractions(mongoTemplate);
    }

    // Scope tests

    @Test
    void expandsRegistrationOnlyScopeToBoth() {

        TextField existing = textField();
        existing.setScope(
                CustomFieldScope.REGISTRATION_ONLY);

        mockTrip(existing);
        mockRecordedAnswer(false, true, "Hello");

        TextField updated = textField();
        updated.setScope(CustomFieldScope.BOTH);

        CustomField result = service.updateCustomField(
                TRIP_ID, FIELD_ID, updated);

        assertEquals(
                CustomFieldScope.BOTH,
                result.getScope());

        captureSavedFields();
    }

    @Test
    void restrictsScopeWhenOnlyTravelerAnswersExist() {

        mockTrip(textField());
        mockRecordedAnswer(false, true, "Hello");

        TextField updated = textField();

        updated.setScope(
                CustomFieldScope.REGISTRATION_ONLY);

        CustomField result = service.updateCustomField(
                TRIP_ID, FIELD_ID, updated);

        assertEquals(
                CustomFieldScope.REGISTRATION_ONLY,
                result.getScope());

        captureSavedFields();
    }

    @Test
    void rejectsRestrictingScopeWithGuestAnswers() {

        mockTrip(textField());
        mockRecordedAnswer(true, true, "Hello");

        TextField updated = textField();

        updated.setScope(
                CustomFieldScope.REGISTRATION_ONLY);

        assertThrows(
                IllegalStateException.class,
                () -> service.updateCustomField(
                        TRIP_ID, FIELD_ID, updated));

        verifyNoInteractions(mongoTemplate);
    }

    @Test
    void rejectsRestrictingScopeWithInactiveGuestAnswers() {

        mockTrip(textField());
        mockRecordedAnswer(true, false, "Hello");

        TextField updated = textField();

        updated.setScope(
                CustomFieldScope.REGISTRATION_ONLY);

        assertThrows(
                IllegalStateException.class,
                () -> service.updateCustomField(
                        TRIP_ID, FIELD_ID, updated));

        verifyNoInteractions(mongoTemplate);
    }

    // Deletion tests

    @Test
    void deletesUnansweredField() {

        mockTrip(textField());

        service.deleteCustomField(TRIP_ID, FIELD_ID);

        assertTrue(captureSavedFields().isEmpty());
    }

    @Test
    void deletesFieldWithEmptyAnswerList() {

        mockTrip(textField());
        mockRecordedAnswer(false, true);

        service.deleteCustomField(TRIP_ID, FIELD_ID);

        assertTrue(captureSavedFields().isEmpty());
    }

    @Test
    void rejectsDeletingFieldWithTravelerAnswers() {

        mockTrip(textField());
        mockRecordedAnswer(false, true, "Hello");

        assertThrows(
                IllegalStateException.class,
                () -> service.deleteCustomField(
                        TRIP_ID, FIELD_ID));

        verifyNoInteractions(mongoTemplate);
    }

    @Test
    void rejectsDeletingFieldWithGuestAnswers() {

        mockTrip(textField());
        mockRecordedAnswer(true, true, "Hello");

        assertThrows(
                IllegalStateException.class,
                () -> service.deleteCustomField(
                        TRIP_ID, FIELD_ID));

        verifyNoInteractions(mongoTemplate);
    }

    @Test
    void rejectsDeletingFieldWithInactiveTravelerAnswers() {

        mockTrip(textField());
        mockRecordedAnswer(false, false, "Hello");

        assertThrows(
                IllegalStateException.class,
                () -> service.deleteCustomField(
                        TRIP_ID, FIELD_ID));

        verifyNoInteractions(mongoTemplate);
    }

    @Test
    void rejectsDeletingFieldWithInactiveGuestAnswers() {

        mockTrip(textField());
        mockRecordedAnswer(true, false, "Hello");

        assertThrows(
                IllegalStateException.class,
                () -> service.deleteCustomField(
                        TRIP_ID, FIELD_ID));

        verifyNoInteractions(mongoTemplate);
    }

    @Test
    void rejectsDeletingMissingField() {

        mockTrip();

        assertThrows(
                NoSuchElementException.class,
                () -> service.deleteCustomField(
                        TRIP_ID, FIELD_ID));

        verifyNoInteractions(mongoTemplate);
    }
}