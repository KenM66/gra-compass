package com.gragroup.compass.converter;

import com.gragroup.compass.model.Registration;
import org.bson.Document;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.mongodb.core.convert.MongoConverter;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class RegistrationActivationMappingTest {

    @Autowired
    private MongoConverter mongoConverter;

    @Test
    void shouldDefaultNewRegistrationToActive() {
        Registration registration = new Registration();

        assertTrue(registration.isActive());
    }

    @Test
    void shouldTreatLegacyRegistrationAsActive() {
        Document document = new Document()
                .append("firstName", "John")
                .append("lastName", "Smith");

        Registration registration = mongoConverter.read(Registration.class, document);

        assertTrue(registration.isActive());
    }

    @Test
    void shouldReadExplicitlyActiveRegistration() {
        Document document = new Document()
                .append("isActive", true);

        Registration registration = mongoConverter.read(Registration.class, document);

        assertTrue(registration.isActive());
    }

    @Test
    void shouldReadExplicitlyInactiveRegistration() {
        Document document = new Document()
                .append("isActive", false);

        Registration registration = mongoConverter.read(Registration.class, document);

        assertFalse(registration.isActive());
    }

    @Test
    void shouldWriteActiveRegistrationToMongoDocument() {
        Registration registration = new Registration();

        Document document = new Document();

        mongoConverter.write(registration, document);

        assertEquals(Boolean.TRUE,
                document.getBoolean("isActive"));
    }

    @Test
    void shouldWriteInactiveRegistrationToMongoDocument() {
        Registration registration = new Registration();
        registration.setActive(false);

        Document document = new Document();

        mongoConverter.write(registration, document);

        assertEquals(Boolean.FALSE,
                document.getBoolean("isActive"));
    }

    @Test
    void shouldPreserveInactiveStatusDuringMongoRoundTrip() {
        Registration original = new Registration();
        original.setActive(false);

        Document document = new Document();

        mongoConverter.write(original, document);

        Registration restored = mongoConverter.read(Registration.class, document);

        assertFalse(restored.isActive());
    }

    @Test
    void shouldPersistReactivatedRegistrationAsActive() {
        Document document = new Document()
                .append("isActive", false);

        Registration registration = mongoConverter.read(Registration.class, document);

        registration.setActive(true);

        Document updatedDocument = new Document();

        mongoConverter.write(registration, updatedDocument);

        assertEquals(Boolean.TRUE,
                updatedDocument.getBoolean("isActive"));
    }
}