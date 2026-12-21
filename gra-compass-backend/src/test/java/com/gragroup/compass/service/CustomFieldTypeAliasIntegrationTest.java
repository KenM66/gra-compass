package com.gragroup.compass.service;

import com.gragroup.compass.model.Trip;
import com.gragroup.compass.model.customfield.*;

import org.bson.Document;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.test.annotation.DirtiesContext;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@DirtiesContext(classMode = DirtiesContext.ClassMode.BEFORE_CLASS)
class CustomFieldTypeAliasIntegrationTest {

    @Autowired
    private MongoTemplate mongoTemplate;

    @Test
    void readsExistingCustomFieldsWithoutPreviouslyWritingThem() {

        String tripId = "custom-field-alias-test-" + UUID.randomUUID();

        var collection = mongoTemplate.getCollection(
                mongoTemplate.getCollectionName(Trip.class));

        Document text = new Document()
                .append("_id", "text-1")
                .append("_class", "customTextField")
                .append("question", "Additional information?")
                .append("required", true)
                .append("scope", "BOTH")
                .append("maxLength", 150);

        Document radio = new Document()
                .append("_id", "radio-1")
                .append("_class", "customRadioField")
                .append("question", "Shirt size?")
                .append("required", false)
                .append("scope", "REGISTRATION_ONLY")
                .append("options", List.of(
                        new Document("_id", "small")
                                .append("label", "Small"),
                        new Document("_id", "medium")
                                .append("label", "Medium")));

        Document checkbox = new Document()
                .append("_id", "checkbox-1")
                .append("_class", "customCheckboxField")
                .append("question", "Preferred gifts?")
                .append("required", false)
                .append("scope", "BOTH")
                .append("options", List.of(
                        new Document("_id", "hat")
                                .append("label", "Hat"),
                        new Document("_id", "shirt")
                                .append("label", "Shirt")));

        Document trip = new Document()
                .append("_id", tripId)
                .append("name", "Type Alias Startup Test")
                .append("destination", "Test Destination")
                .append("customFieldsRevision", 3L)
                .append("customFields",
                        List.of(text, radio, checkbox));

        try {

            collection.insertOne(trip);

            Trip persisted = mongoTemplate.findById(
                    tripId, Trip.class);

            assertNotNull(persisted);

            assertEquals(
                    3,
                    persisted.getCustomFields().size());

            TextField persistedText = assertInstanceOf(
                    TextField.class,
                    persisted.getCustomFields().get(0));

            RadioField persistedRadio = assertInstanceOf(
                    RadioField.class,
                    persisted.getCustomFields().get(1));

            CheckboxField persistedCheckbox = assertInstanceOf(
                    CheckboxField.class,
                    persisted.getCustomFields().get(2));

            assertEquals("text-1", persistedText.getId());
            assertEquals(150, persistedText.getMaxLength());
            assertTrue(persistedText.isRequired());

            assertEquals("radio-1", persistedRadio.getId());

            assertEquals(
                    CustomFieldScope.REGISTRATION_ONLY,
                    persistedRadio.getScope());

            assertEquals(
                    "small",
                    persistedRadio.getOptions()
                            .getFirst().getId());

            assertEquals(
                    "Small",
                    persistedRadio.getOptions()
                            .getFirst().getLabel());

            assertEquals(
                    "checkbox-1",
                    persistedCheckbox.getId());

            assertEquals(
                    "hat",
                    persistedCheckbox.getOptions()
                            .getFirst().getId());

            assertEquals(
                    "Hat",
                    persistedCheckbox.getOptions()
                            .getFirst().getLabel());

            assertEquals(
                    3L,
                    persisted.getCustomFieldsRevision());

        } finally {

            collection.deleteOne(
                    new Document("_id", tripId));
        }
    }
}