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
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;

import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.NoSuchElementException;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class CustomFieldAnswerServiceTest {

    private static final String TRIP_ID = "trip123";
    private static final String REGISTRATION_ID = "reg123";
    private static final int TRAVELER_NUMBER = 1001;

    private TripRepository tripRepository;
    private RegistrationRepository registrationRepository;
    private MongoTemplate mongoTemplate;
    private CustomFieldAnswerService service;

    private Trip trip;
    private Registration registration;

    @BeforeEach
    void setUp() {

        tripRepository = mock(TripRepository.class);

        registrationRepository = mock(RegistrationRepository.class);

        mongoTemplate = mock(MongoTemplate.class);

        service = new CustomFieldAnswerService(
                tripRepository,
                registrationRepository,
                mongoTemplate,
                new CustomFieldAnswerValidator());

        trip = new Trip();
        trip.setId(TRIP_ID);

        trip.setCustomFields(List.of(
                textField(),
                radioField(),
                checkboxField()));

        registration = new Registration();
        registration.setId(REGISTRATION_ID);
        registration.setTripId(TRIP_ID);
        registration.setTravelerNumber(TRAVELER_NUMBER);
        registration.setFirstName("John");
        registration.setLastName("Smith");
        registration.setActive(true);

        when(tripRepository.findById(TRIP_ID))
                .thenReturn(Optional.of(trip));

        when(registrationRepository
                .findByTripIdAndTravelerNumber(
                        TRIP_ID, TRAVELER_NUMBER))
                .thenReturn(Optional.of(registration));

        when(mongoTemplate.updateFirst(
                any(Query.class),
                any(Update.class),
                eq(Trip.class)))
                .thenReturn(
                        UpdateResult.acknowledged(1, 1L, null));

        when(mongoTemplate.findAndModify(
                any(Query.class),
                any(Update.class),
                any(FindAndModifyOptions.class),
                eq(Registration.class)))
                .thenReturn(registration);
    }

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

    private void addGuest() {

        Guest guest = new Guest();
        guest.setFirstName("Jane");
        guest.setLastName("Smith");

        registration.setBringingGuest(true);
        registration.setGuest(guest);
    }

    private Registration saveTraveler(
            CustomFieldAnswer... answers) {

        return service.saveTravelerAnswers(
                TRIP_ID,
                TRAVELER_NUMBER,
                Arrays.asList(answers));
    }

    private Registration saveGuest(
            CustomFieldAnswer... answers) {

        return service.saveGuestAnswers(
                TRIP_ID,
                TRAVELER_NUMBER,
                Arrays.asList(answers));
    }

    @SuppressWarnings("unchecked")
    private List<CustomFieldAnswer> captureSavedAnswers(
            boolean guest) {

        ArgumentCaptor<Query> queryCaptor = ArgumentCaptor.forClass(Query.class);

        ArgumentCaptor<Update> updateCaptor = ArgumentCaptor.forClass(Update.class);

        ArgumentCaptor<FindAndModifyOptions> optionsCaptor = ArgumentCaptor.forClass(
                FindAndModifyOptions.class);

        verify(mongoTemplate).findAndModify(
                queryCaptor.capture(),
                updateCaptor.capture(),
                optionsCaptor.capture(),
                eq(Registration.class));

        Document query = queryCaptor.getValue().getQueryObject();

        assertEquals(REGISTRATION_ID, query.get("id"));

        if (guest) {

            assertEquals(true, query.get("bringingGuest"));

            assertEquals(
                    new Document("$ne", null),
                    query.get("guest"));

        } else {

            assertFalse(query.containsKey("bringingGuest"));
            assertFalse(query.containsKey("guest"));
        }

        assertTrue(optionsCaptor.getValue().isReturnNew());
        assertFalse(optionsCaptor.getValue().isUpsert());

        Document fields = updateCaptor.getValue()
                .getUpdateObject()
                .get("$set", Document.class);

        assertEquals(1, fields.size());

        String property = guest
                ? "guest.customFieldAnswers"
                : "customFieldAnswers";

        assertTrue(fields.containsKey(property));

        verify(registrationRepository, never())
                .save(any(Registration.class));

        return (List<CustomFieldAnswer>) fields.get(property);
    }

    // Successful traveler answer submissions

    @Test
    void savesTravelerTextAnswer() {

        Registration result = saveTraveler(
                answer("text-1", "Additional details"));

        List<CustomFieldAnswer> saved = captureSavedAnswers(false);

        assertEquals(1, saved.size());

        assertEquals(
                List.of("Additional details"),
                saved.getFirst().getAnswers());

        assertSame(registration, result);
    }

    @Test
    void savesTravelerRadioAnswer() {

        saveTraveler(answer("radio-1", "medium"));

        List<CustomFieldAnswer> saved = captureSavedAnswers(false);

        assertEquals(
                List.of("medium"),
                saved.getFirst().getAnswers());
    }

    @Test
    void savesTravelerCheckboxAnswers() {

        saveTraveler(
                answer("checkbox-1", "hat", "shirt"));

        List<CustomFieldAnswer> saved = captureSavedAnswers(false);

        assertEquals(
                List.of("hat", "shirt"),
                saved.getFirst().getAnswers());
    }

    @Test
    void savesMultipleCustomFieldAnswers() {

        saveTraveler(
                answer("text-1", "Hello"),
                answer("radio-1", "medium"),
                answer("checkbox-1", "hat", "bag"));

        List<CustomFieldAnswer> saved = captureSavedAnswers(false);

        assertEquals(3, saved.size());

        assertEquals("text-1",
                saved.get(0).getCustomFieldId());

        assertEquals("radio-1",
                saved.get(1).getCustomFieldId());

        assertEquals("checkbox-1",
                saved.get(2).getCustomFieldId());
    }

    @Test
    void replacesExistingAnswerList() {

        registration.setCustomFieldAnswers(List.of(
                answer("text-1", "Old answer"),
                answer("radio-1", "small")));

        saveTraveler(answer("radio-1", "large"));

        List<CustomFieldAnswer> saved = captureSavedAnswers(false);

        assertEquals(1, saved.size());

        assertEquals(
                "radio-1",
                saved.getFirst().getCustomFieldId());

        assertEquals(
                List.of("large"),
                saved.getFirst().getAnswers());
    }

    @Test
    void clearsAllTravelerAnswers() {

        registration.setCustomFieldAnswers(List.of(
                answer("text-1", "Old answer")));

        saveTraveler();

        assertTrue(
                captureSavedAnswers(false).isEmpty());
    }

    @Test
    void excludesEmptyAnswerEntries() {

        saveTraveler(
                answer("text-1"),
                answer("radio-1", "medium"),
                answer("checkbox-1"));

        List<CustomFieldAnswer> saved = captureSavedAnswers(false);

        assertEquals(1, saved.size());

        assertEquals(
                "radio-1",
                saved.getFirst().getCustomFieldId());
    }

    @Test
    void permitsEditingInactiveTravelerAnswers() {

        registration.setActive(false);

        saveTraveler(answer("text-1", "Hello"));

        assertEquals(
                1,
                captureSavedAnswers(false).size());
    }

    @Test
    void permitsUnansweredRequiredField() {

        trip.getCustomFields().getFirst()
                .setRequired(true);

        saveTraveler(answer("radio-1", "medium"));

        assertEquals(
                1,
                captureSavedAnswers(false).size());
    }

    // Guest answer submissions

    @Test
    void savesGuestAnswers() {

        addGuest();

        saveGuest(
                answer("text-1", "Guest information"),
                answer("radio-1", "small"));

        assertEquals(
                2,
                captureSavedAnswers(true).size());
    }

    @Test
    void clearsGuestAnswers() {

        addGuest();

        registration.getGuest()
                .setCustomFieldAnswers(List.of(
                        answer("text-1", "Old answer")));

        saveGuest();

        assertTrue(
                captureSavedAnswers(true).isEmpty());
    }

    @Test
    void rejectsGuestAnswersWithoutGuest() {

        assertThrows(
                IllegalStateException.class,
                () -> saveGuest(
                        answer("text-1", "Hello")));

        verifyNoInteractions(mongoTemplate);
    }

    @Test
    void rejectsGuestAnswersWhenGuestFlagIsFalse() {

        addGuest();
        registration.setBringingGuest(false);

        assertThrows(
                IllegalStateException.class,
                () -> saveGuest(
                        answer("text-1", "Hello")));

        verifyNoInteractions(mongoTemplate);
    }

    @Test
    void rejectsGuestAnswersWhenGuestObjectIsMissing() {

        registration.setBringingGuest(true);

        assertThrows(
                IllegalStateException.class,
                () -> saveGuest(
                        answer("text-1", "Hello")));

        verifyNoInteractions(mongoTemplate);
    }

    @Test
    void rejectsGuestAnswerForRegistrationOnlyField() {

        addGuest();

        trip.getCustomFields().getFirst()
                .setScope(
                        CustomFieldScope.REGISTRATION_ONLY);

        assertThrows(
                IllegalArgumentException.class,
                () -> saveGuest(
                        answer("text-1", "Hello")));

        verifyNoInteractions(mongoTemplate);
    }

    @Test
    void acceptsTravelerAnswerForRegistrationOnlyField() {

        trip.getCustomFields().getFirst()
                .setScope(
                        CustomFieldScope.REGISTRATION_ONLY);

        saveTraveler(answer("text-1", "Hello"));

        assertEquals(
                1,
                captureSavedAnswers(false).size());
    }

    // Invalid submissions

    @Test
    void rejectsMissingTrip() {

        when(tripRepository.findById(TRIP_ID))
                .thenReturn(Optional.empty());

        assertThrows(
                NoSuchElementException.class,
                () -> saveTraveler(
                        answer("text-1", "Hello")));

        verifyNoInteractions(mongoTemplate);
        verifyNoInteractions(registrationRepository);
    }

    @Test
    void rejectsMissingRegistration() {

        when(registrationRepository
                .findByTripIdAndTravelerNumber(
                        TRIP_ID, TRAVELER_NUMBER))
                .thenReturn(Optional.empty());

        assertThrows(
                NoSuchElementException.class,
                () -> saveTraveler(
                        answer("text-1", "Hello")));

        verifyNoInteractions(mongoTemplate);
    }

    @Test
    void rejectsNullAnswerList() {

        assertThrows(
                IllegalArgumentException.class,
                () -> service.saveTravelerAnswers(
                        TRIP_ID,
                        TRAVELER_NUMBER,
                        null));

        verifyNoInteractions(mongoTemplate);
    }

    @Test
    void rejectsNullAnswerEntry() {

        assertThrows(
                IllegalArgumentException.class,
                () -> saveTraveler(
                        (CustomFieldAnswer) null));

        verifyNoInteractions(mongoTemplate);
    }

    @Test
    void rejectsNullFieldId() {

        assertThrows(
                IllegalArgumentException.class,
                () -> saveTraveler(
                        answer(null, "Hello")));

        verifyNoInteractions(mongoTemplate);
    }

    @Test
    void rejectsUnknownFieldId() {

        assertThrows(
                IllegalArgumentException.class,
                () -> saveTraveler(
                        answer("unknown", "Hello")));

        verifyNoInteractions(mongoTemplate);
    }

    @Test
    void rejectsDuplicateFieldIds() {

        assertThrows(
                IllegalArgumentException.class,
                () -> saveTraveler(
                        answer("text-1", "First"),
                        answer("text-1", "Second")));

        verifyNoInteractions(mongoTemplate);
    }

    @Test
    void rejectsInvalidRadioOption() {

        assertThrows(
                IllegalArgumentException.class,
                () -> saveTraveler(
                        answer("radio-1", "unknown")));

        verifyNoInteractions(mongoTemplate);
    }

    @Test
    void rejectsEntireSubmissionWhenOneAnswerIsInvalid() {

        assertThrows(
                IllegalArgumentException.class,
                () -> saveTraveler(
                        answer("text-1", "Valid answer"),
                        answer("radio-1", "unknown")));

        verifyNoInteractions(mongoTemplate);
    }

    @Test
    void handlesLegacyNullCustomFields() {

        trip.setCustomFields(null);

        saveTraveler();

        assertTrue(
                captureSavedAnswers(false).isEmpty());
    }

    // Database coordination

    @Test
    void incrementsTripRevisionBeforeSavingAnswers() {

        saveTraveler(answer("text-1", "Hello"));

        ArgumentCaptor<Query> queryCaptor = ArgumentCaptor.forClass(Query.class);

        ArgumentCaptor<Update> updateCaptor = ArgumentCaptor.forClass(Update.class);

        var order = inOrder(mongoTemplate);

        order.verify(mongoTemplate).updateFirst(
                queryCaptor.capture(),
                updateCaptor.capture(),
                eq(Trip.class));

        order.verify(mongoTemplate).findAndModify(
                any(Query.class),
                any(Update.class),
                any(FindAndModifyOptions.class),
                eq(Registration.class));

        assertEquals(
                TRIP_ID,
                queryCaptor.getValue()
                        .getQueryObject().get("id"));

        Document update = updateCaptor.getValue().getUpdateObject();

        assertEquals(
                new Document("customFieldsRevision", 1L),
                update.get("$inc"));

        assertEquals(1, update.size());
    }

    @Test
    void rejectsSubmissionWhenTripDisappears() {

        when(mongoTemplate.updateFirst(
                any(Query.class),
                any(Update.class),
                eq(Trip.class)))
                .thenReturn(
                        UpdateResult.acknowledged(
                                0, 0L, null));

        assertThrows(
                NoSuchElementException.class,
                () -> saveTraveler(
                        answer("text-1", "Hello")));

        verify(mongoTemplate, never()).findAndModify(
                any(Query.class),
                any(Update.class),
                any(FindAndModifyOptions.class),
                eq(Registration.class));
    }

    @Test
    void rejectsSubmissionWhenRegistrationDisappears() {

        when(mongoTemplate.findAndModify(
                any(Query.class),
                any(Update.class),
                any(FindAndModifyOptions.class),
                eq(Registration.class)))
                .thenReturn(null);

        assertThrows(
                IllegalStateException.class,
                () -> saveTraveler(
                        answer("text-1", "Hello")));
    }

    @Test
    void returnsUpdatedRegistrationFromDatabase() {

        Registration updated = new Registration();
        updated.setId(REGISTRATION_ID);
        updated.setFirstName("Updated Name");

        when(mongoTemplate.findAndModify(
                any(Query.class),
                any(Update.class),
                any(FindAndModifyOptions.class),
                eq(Registration.class)))
                .thenReturn(updated);

        Registration result = saveTraveler(
                answer("text-1", "Hello"));

        assertSame(updated, result);
    }
}