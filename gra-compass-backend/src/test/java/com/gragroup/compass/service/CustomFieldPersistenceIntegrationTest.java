package com.gragroup.compass.service;

import com.gragroup.compass.model.Trip;
import com.gragroup.compass.model.Registration;
import com.gragroup.compass.model.Guest;
import com.gragroup.compass.model.customfield.*;
import com.gragroup.compass.repository.TripRepository;
import com.gragroup.compass.repository.RegistrationRepository;

import org.bson.Document;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class CustomFieldPersistenceIntegrationTest {

    @Autowired
    private CustomFieldService customFieldService;

    @Autowired
    private CustomFieldAnswerService customFieldAnswerService;

    @Autowired
    private TripRepository tripRepository;

    @Autowired
    private RegistrationRepository registrationRepository;

    @Autowired
    private MongoTemplate mongoTemplate;

    private String tripId;
    private String registrationId;

    private static final int TRAVELER_NUMBER = 1001;

    @BeforeEach
    void setUp() {

        tripId = "custom-field-test-" + UUID.randomUUID();
        registrationId = UUID.randomUUID().toString();

        Trip trip = new Trip();
        trip.setId(tripId);
        trip.setName("Custom Field Integration Test");
        trip.setDestination("Test Destination");

        tripRepository.save(trip);

        Registration registration = new Registration();

        registration.setId(registrationId);
        registration.setTripId(tripId);
        registration.setTravelerNumber(TRAVELER_NUMBER);
        registration.setFirstName("John");
        registration.setLastName("Smith");
        registration.setActive(true);
        registration.setBringingGuest(true);

        Guest guest = new Guest();
        guest.setFirstName("Jane");
        guest.setLastName("Smith");

        registration.setGuest(guest);

        registrationRepository.save(registration);
    }

    @AfterEach
    void tearDown() {

        if (registrationId != null) {
            registrationRepository.deleteById(registrationId);
        }

        if (tripId != null) {
            tripRepository.deleteById(tripId);
        }
    }

    private Trip reloadTrip() {

        return tripRepository.findById(tripId)
                .orElseThrow();
    }

    private Registration reloadRegistration() {

        return registrationRepository
                .findById(registrationId)
                .orElseThrow();
    }

    private TextField textField() {

        TextField field = new TextField();
        field.setQuestion("Additional information?");
        field.setMaxLength(150);
        field.setRequired(true);
        field.setScope(CustomFieldScope.BOTH);

        return field;
    }

    private RadioField radioField() {

        RadioField field = new RadioField();
        field.setQuestion("Shirt size?");

        field.setOptions(new ArrayList<>(List.of(
                option("Small"),
                option("Medium"),
                option("Large"))));

        return field;
    }

    private CheckboxField checkboxField() {

        CheckboxField field = new CheckboxField();
        field.setQuestion("Preferred gifts?");

        field.setOptions(new ArrayList<>(List.of(
                option("Hat"),
                option("Shirt"),
                option("Bag"))));

        return field;
    }

    private FieldOption option(String label) {

        FieldOption option = new FieldOption();
        option.setLabel(label);

        return option;
    }

    private CustomFieldAnswer answer(
            String fieldId,
            String... values) {

        CustomFieldAnswer answer = new CustomFieldAnswer();

        answer.setCustomFieldId(fieldId);
        answer.setAnswers(List.of(values));

        return answer;
    }

    private Document rawTrip() {

        Document document = mongoTemplate
                .getCollection(
                        mongoTemplate.getCollectionName(Trip.class))
                .find(new Document("_id", tripId))
                .first();

        assertNotNull(document);

        return document;
    }

    // Polymorphic persistence

    @Test
    void persistsAndReloadsTextField() {

        TextField created = (TextField) customFieldService.createCustomField(
                tripId, textField());

        TextField persisted = assertInstanceOf(
                TextField.class,
                reloadTrip().getCustomFields().getFirst());

        assertEquals(created.getId(), persisted.getId());

        assertEquals(
                "Additional information?",
                persisted.getQuestion());

        assertEquals(150, persisted.getMaxLength());
        assertTrue(persisted.isRequired());

        assertEquals(
                CustomFieldScope.BOTH,
                persisted.getScope());
    }

    @Test
    void persistsAndReloadsRadioField() {

        RadioField created = (RadioField) customFieldService.createCustomField(
                tripId, radioField());

        RadioField persisted = assertInstanceOf(
                RadioField.class,
                reloadTrip().getCustomFields().getFirst());

        assertEquals(created.getId(), persisted.getId());
        assertEquals(3, persisted.getOptions().size());

        for (int index = 0; index < 3; index++) {

            assertEquals(
                    created.getOptions().get(index).getId(),
                    persisted.getOptions().get(index).getId());

            assertEquals(
                    created.getOptions().get(index).getLabel(),
                    persisted.getOptions().get(index).getLabel());
        }
    }

    @Test
    void persistsAndReloadsCheckboxField() {

        CheckboxField created = (CheckboxField) customFieldService.createCustomField(
                tripId, checkboxField());

        CheckboxField persisted = assertInstanceOf(
                CheckboxField.class,
                reloadTrip().getCustomFields().getFirst());

        assertEquals(created.getId(), persisted.getId());
        assertEquals(3, persisted.getOptions().size());

        for (int index = 0; index < 3; index++) {

            assertEquals(
                    created.getOptions().get(index).getId(),
                    persisted.getOptions().get(index).getId());

            assertEquals(
                    created.getOptions().get(index).getLabel(),
                    persisted.getOptions().get(index).getLabel());
        }
    }

    @Test
    void persistsMixedFieldTypesInOriginalOrder() {

        CustomField text = customFieldService
                .createCustomField(tripId, textField());

        CustomField radio = customFieldService
                .createCustomField(tripId, radioField());

        CustomField checkbox = customFieldService
                .createCustomField(tripId, checkboxField());

        List<CustomField> fields = reloadTrip().getCustomFields();

        assertEquals(3, fields.size());

        assertInstanceOf(TextField.class, fields.get(0));
        assertInstanceOf(RadioField.class, fields.get(1));
        assertInstanceOf(CheckboxField.class, fields.get(2));

        assertEquals(text.getId(), fields.get(0).getId());
        assertEquals(radio.getId(), fields.get(1).getId());
        assertEquals(checkbox.getId(), fields.get(2).getId());
    }

    @Test
    void storesExpectedMongoTypeAliases() {

        customFieldService.createCustomField(
                tripId, textField());

        customFieldService.createCustomField(
                tripId, radioField());

        customFieldService.createCustomField(
                tripId, checkboxField());

        List<Document> fields = rawTrip()
                .getList("customFields", Document.class);

        assertEquals(3, fields.size());

        assertEquals(
                "customTextField",
                fields.get(0).getString("_class"));

        assertEquals(
                "customRadioField",
                fields.get(1).getString("_class"));

        assertEquals(
                "customCheckboxField",
                fields.get(2).getString("_class"));
    }

    @Test
    void persistsRegistrationOnlyScope() {

        TextField field = textField();

        field.setScope(
                CustomFieldScope.REGISTRATION_ONLY);

        customFieldService.createCustomField(tripId, field);

        assertEquals(
                CustomFieldScope.REGISTRATION_ONLY,
                reloadTrip().getCustomFields()
                        .getFirst().getScope());
    }

    // Field updates and deletion

    @Test
    void persistsQuestionUpdateWithoutChangingId() {

        CustomField created = customFieldService
                .createCustomField(tripId, textField());

        TextField updated = textField();
        updated.setQuestion("Updated question?");
        updated.setMaxLength(250);

        customFieldService.updateCustomField(
                tripId, created.getId(), updated);

        TextField persisted = assertInstanceOf(
                TextField.class,
                reloadTrip().getCustomFields().getFirst());

        assertEquals(created.getId(), persisted.getId());
        assertEquals("Updated question?", persisted.getQuestion());
        assertEquals(250, persisted.getMaxLength());
    }

    @Test
    void persistsOptionRenameWithoutChangingOptionId() {

        RadioField created = (RadioField) customFieldService.createCustomField(
                tripId, radioField());

        String optionId = created.getOptions().getFirst().getId();

        created.getOptions().getFirst()
                .setLabel("Adult Small");

        customFieldService.updateCustomField(
                tripId, created.getId(), created);

        RadioField persisted = assertInstanceOf(
                RadioField.class,
                reloadTrip().getCustomFields().getFirst());

        assertEquals(
                optionId,
                persisted.getOptions().getFirst().getId());

        assertEquals(
                "Adult Small",
                persisted.getOptions().getFirst().getLabel());
    }

    @Test
    void persistsUnansweredFieldTypeChange() {

        CustomField created = customFieldService
                .createCustomField(tripId, textField());

        customFieldService.updateCustomField(
                tripId, created.getId(), radioField());

        RadioField persisted = assertInstanceOf(
                RadioField.class,
                reloadTrip().getCustomFields().getFirst());

        assertEquals(created.getId(), persisted.getId());
        assertEquals(3, persisted.getOptions().size());

        assertEquals(
                "customRadioField",
                rawTrip()
                        .getList("customFields", Document.class)
                        .getFirst()
                        .getString("_class"));
    }

    @Test
    void deletesFieldWithoutRemovingOtherFields() {

        CustomField text = customFieldService
                .createCustomField(tripId, textField());

        CustomField radio = customFieldService
                .createCustomField(tripId, radioField());

        customFieldService.deleteCustomField(
                tripId, text.getId());

        List<CustomField> fields = reloadTrip().getCustomFields();

        assertEquals(1, fields.size());
        assertEquals(radio.getId(), fields.getFirst().getId());
        assertInstanceOf(RadioField.class, fields.getFirst());
    }

    @Test
    void preservesUnrelatedTripProperties() {

        CustomField created = customFieldService
                .createCustomField(tripId, textField());

        customFieldService.updateCustomField(
                tripId, created.getId(), radioField());

        customFieldService.deleteCustomField(
                tripId, created.getId());

        Trip persisted = reloadTrip();

        assertEquals(
                "Custom Field Integration Test",
                persisted.getName());

        assertEquals(
                "Test Destination",
                persisted.getDestination());

        assertEquals(tripId, persisted.getId());
        assertTrue(persisted.getCustomFields().isEmpty());
    }

    // Answer persistence

    @Test
    void persistsTravelerTextAnswer() {

        CustomField field = customFieldService
                .createCustomField(tripId, textField());

        customFieldAnswerService.saveTravelerAnswers(
                tripId,
                TRAVELER_NUMBER,
                List.of(answer(field.getId(), "Hello")));

        CustomFieldAnswer persisted = reloadRegistration()
                .getCustomFieldAnswers().getFirst();

        assertEquals(field.getId(), persisted.getCustomFieldId());

        assertEquals(
                List.of("Hello"),
                persisted.getAnswers());
    }

    @Test
    void persistsTravelerRadioAnswer() {

        RadioField field = (RadioField) customFieldService.createCustomField(
                tripId, radioField());

        String optionId = field.getOptions().getFirst().getId();

        customFieldAnswerService.saveTravelerAnswers(
                tripId,
                TRAVELER_NUMBER,
                List.of(answer(field.getId(), optionId)));

        assertEquals(
                List.of(optionId),
                reloadRegistration()
                        .getCustomFieldAnswers()
                        .getFirst().getAnswers());
    }

    @Test
    void persistsMultipleCheckboxSelections() {

        CheckboxField field = (CheckboxField) customFieldService.createCustomField(
                tripId, checkboxField());

        String firstOption = field.getOptions().get(0).getId();

        String secondOption = field.getOptions().get(1).getId();

        customFieldAnswerService.saveTravelerAnswers(
                tripId,
                TRAVELER_NUMBER,
                List.of(answer(
                        field.getId(),
                        firstOption,
                        secondOption)));

        assertEquals(
                List.of(firstOption, secondOption),
                reloadRegistration()
                        .getCustomFieldAnswers()
                        .getFirst().getAnswers());
    }

    @Test
    void persistsTravelerAndGuestAnswersIndependently() {

        CustomField field = customFieldService
                .createCustomField(tripId, textField());

        customFieldAnswerService.saveTravelerAnswers(
                tripId,
                TRAVELER_NUMBER,
                List.of(answer(
                        field.getId(), "Traveler answer")));

        customFieldAnswerService.saveGuestAnswers(
                tripId,
                TRAVELER_NUMBER,
                List.of(answer(
                        field.getId(), "Guest answer")));

        Registration persisted = reloadRegistration();

        assertEquals(
                List.of("Traveler answer"),
                persisted.getCustomFieldAnswers()
                        .getFirst().getAnswers());

        assertEquals(
                List.of("Guest answer"),
                persisted.getGuest()
                        .getCustomFieldAnswers()
                        .getFirst().getAnswers());
    }

    @Test
    void clearsTravelerAnswersWithoutClearingGuestAnswers() {

        CustomField field = customFieldService
                .createCustomField(tripId, textField());

        customFieldAnswerService.saveTravelerAnswers(
                tripId,
                TRAVELER_NUMBER,
                List.of(answer(field.getId(), "Traveler")));

        customFieldAnswerService.saveGuestAnswers(
                tripId,
                TRAVELER_NUMBER,
                List.of(answer(field.getId(), "Guest")));

        customFieldAnswerService.saveTravelerAnswers(
                tripId,
                TRAVELER_NUMBER,
                List.of());

        Registration persisted = reloadRegistration();

        assertTrue(persisted.getCustomFieldAnswers().isEmpty());

        assertEquals(
                List.of("Guest"),
                persisted.getGuest()
                        .getCustomFieldAnswers()
                        .getFirst().getAnswers());
    }

    @Test
    void clearsGuestAnswersWithoutClearingTravelerAnswers() {

        CustomField field = customFieldService
                .createCustomField(tripId, textField());

        customFieldAnswerService.saveTravelerAnswers(
                tripId,
                TRAVELER_NUMBER,
                List.of(answer(field.getId(), "Traveler")));

        customFieldAnswerService.saveGuestAnswers(
                tripId,
                TRAVELER_NUMBER,
                List.of(answer(field.getId(), "Guest")));

        customFieldAnswerService.saveGuestAnswers(
                tripId,
                TRAVELER_NUMBER,
                List.of());

        Registration persisted = reloadRegistration();

        assertTrue(
                persisted.getGuest()
                        .getCustomFieldAnswers().isEmpty());

        assertEquals(
                List.of("Traveler"),
                persisted.getCustomFieldAnswers()
                        .getFirst().getAnswers());
    }

    @Test
    void preservesRegistrationProfileWhenSavingAnswers() {

        CustomField field = customFieldService
                .createCustomField(tripId, textField());

        customFieldAnswerService.saveTravelerAnswers(
                tripId,
                TRAVELER_NUMBER,
                List.of(answer(field.getId(), "Traveler")));

        customFieldAnswerService.saveGuestAnswers(
                tripId,
                TRAVELER_NUMBER,
                List.of(answer(field.getId(), "Guest")));

        Registration persisted = reloadRegistration();

        assertEquals("John", persisted.getFirstName());
        assertEquals("Smith", persisted.getLastName());
        assertEquals("Jane", persisted.getGuest().getFirstName());
        assertEquals("Smith", persisted.getGuest().getLastName());

        assertEquals(tripId, persisted.getTripId());

        assertEquals(
                TRAVELER_NUMBER,
                persisted.getTravelerNumber());

        assertTrue(persisted.isActive());
        assertTrue(persisted.isBringingGuest());
    }

    // Legacy document compatibility

    @Test
    void handlesLegacyTripWithoutCustomFieldProperties() {

        mongoTemplate.updateFirst(
                Query.query(Criteria.where("id").is(tripId)),
                new Update()
                        .unset("customFields")
                        .unset("customFieldsRevision"),
                Trip.class);

        assertTrue(
                customFieldService
                        .getCustomFields(tripId).isEmpty());

        customFieldService.createCustomField(
                tripId, textField());

        assertEquals(
                1,
                reloadTrip().getCustomFields().size());

        assertEquals(
                1L,
                reloadTrip().getCustomFieldsRevision());
    }

    @Test
    void handlesLegacyRegistrationWithoutAnswerProperties() {

        CustomField field = customFieldService
                .createCustomField(tripId, textField());

        mongoTemplate.updateFirst(
                Query.query(
                        Criteria.where("id").is(registrationId)),
                new Update()
                        .unset("customFieldAnswers")
                        .unset("guest.customFieldAnswers"),
                Registration.class);

        Registration legacy = reloadRegistration();

        assertNotNull(legacy.getCustomFieldAnswers());

        assertTrue(
                legacy.getCustomFieldAnswers().isEmpty());

        assertNotNull(
                legacy.getGuest().getCustomFieldAnswers());

        assertTrue(
                legacy.getGuest()
                        .getCustomFieldAnswers().isEmpty());

        customFieldAnswerService.saveTravelerAnswers(
                tripId,
                TRAVELER_NUMBER,
                List.of(answer(field.getId(), "Traveler")));

        customFieldAnswerService.saveGuestAnswers(
                tripId,
                TRAVELER_NUMBER,
                List.of(answer(field.getId(), "Guest")));

        Registration persisted = reloadRegistration();

        assertEquals(
                1,
                persisted.getCustomFieldAnswers().size());

        assertEquals(
                1,
                persisted.getGuest()
                        .getCustomFieldAnswers().size());
    }

    // Revision persistence

    @Test
    void incrementsRevisionForEveryCustomFieldMutation() {

        long initialRevision = reloadTrip().getCustomFieldsRevision();

        CustomField field = customFieldService
                .createCustomField(tripId, textField());

        assertEquals(
                initialRevision + 1,
                reloadTrip().getCustomFieldsRevision());

        customFieldService.updateCustomField(
                tripId, field.getId(), textField());

        assertEquals(
                initialRevision + 2,
                reloadTrip().getCustomFieldsRevision());

        customFieldAnswerService.saveTravelerAnswers(
                tripId,
                TRAVELER_NUMBER,
                List.of(answer(field.getId(), "Hello")));

        assertEquals(
                initialRevision + 3,
                reloadTrip().getCustomFieldsRevision());

        customFieldAnswerService.saveTravelerAnswers(
                tripId,
                TRAVELER_NUMBER,
                List.of());

        assertEquals(
                initialRevision + 4,
                reloadTrip().getCustomFieldsRevision());

        customFieldService.deleteCustomField(
                tripId, field.getId());

        assertEquals(
                initialRevision + 5,
                reloadTrip().getCustomFieldsRevision());
    }
}