package com.gragroup.compass.converter;

import com.gragroup.compass.model.Guest;
import com.gragroup.compass.model.Registration;
import org.bson.Document;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.mongodb.core.convert.MongoConverter;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class RegistrationDateMappingTest {

        @Autowired
        private MongoConverter mongoConverter;

        @Test
        void shouldStoreTravelerAndGuestDatesAsStrings() {

                Registration registration = new Registration();
                registration.setDateOfBirth(LocalDate.of(1987, 6, 9));
                registration.setPassportIssueDate(LocalDate.of(2024, 3, 15));
                registration.setPassportExpiration(LocalDate.of(2034, 3, 15));
                registration.setBringingGuest(true);

                Guest guest = new Guest();
                guest.setDateOfBirth(LocalDate.of(1990, 8, 20));
                guest.setPassportIssueDate(LocalDate.of(2025, 4, 10));
                guest.setPassportExpiration(LocalDate.of(2035, 4, 10));

                registration.setGuest(guest);

                Document document = new Document();
                mongoConverter.write(registration, document);

                assertEquals("1987-06-09", document.getString("dateOfBirth"));
                assertEquals("2024-03-15", document.getString("passportIssueDate"));
                assertEquals("2034-03-15", document.getString("passportExpiration"));

                Document guestDocument = document.get("guest", Document.class);

                assertNotNull(guestDocument);
                assertEquals("1990-08-20", guestDocument.getString("dateOfBirth"));
                assertEquals("2025-04-10", guestDocument.getString("passportIssueDate"));
                assertEquals("2035-04-10", guestDocument.getString("passportExpiration"));
        }

        @Test
        void shouldReadExistingIsoDateStrings() {

                Document document = new Document()
                                .append("dateOfBirth", "1987-06-09")
                                .append("passportExpiration", "2034-03-15")
                                .append("bringingGuest", true)
                                .append("guest", new Document()
                                                .append("dateOfBirth", "1990-08-20")
                                                .append("passportExpiration", "2035-04-10"));

                Registration registration = mongoConverter.read(Registration.class, document);

                assertEquals(LocalDate.of(1987, 6, 9),
                                registration.getDateOfBirth());

                assertEquals(LocalDate.of(2034, 3, 15),
                                registration.getPassportExpiration());

                assertNull(registration.getPassportIssueDate());

                assertEquals(LocalDate.of(1990, 8, 20),
                                registration.getGuest().getDateOfBirth());

                assertEquals(LocalDate.of(2035, 4, 10),
                                registration.getGuest().getPassportExpiration());

                assertNull(registration.getGuest().getPassportIssueDate());
        }

        @Test
        void shouldReadLegacyEmptyDatesAsNull() {

                Document document = new Document()
                                .append("dateOfBirth", "")
                                .append("passportExpiration", "")
                                .append("bringingGuest", true)
                                .append("guest", new Document()
                                                .append("dateOfBirth", "")
                                                .append("passportExpiration", ""));

                Registration registration = mongoConverter.read(Registration.class, document);

                assertNull(registration.getDateOfBirth());
                assertNull(registration.getPassportExpiration());
                assertNull(registration.getGuest().getDateOfBirth());
                assertNull(registration.getGuest().getPassportExpiration());
        }

        @Test
        void shouldHandleMissingAndNullDates() {

                Document document = new Document()
                                .append("dateOfBirth", null)
                                .append("bringingGuest", true)
                                .append("guest", new Document()
                                                .append("passportExpiration", null));

                Registration registration = mongoConverter.read(Registration.class, document);

                assertNull(registration.getDateOfBirth());
                assertNull(registration.getPassportIssueDate());
                assertNull(registration.getPassportExpiration());

                assertNotNull(registration.getGuest());
                assertNull(registration.getGuest().getDateOfBirth());
                assertNull(registration.getGuest().getPassportIssueDate());
                assertNull(registration.getGuest().getPassportExpiration());
        }

        @Test
        void shouldPreserveDatesDuringMongoRoundTrip() {

                Registration original = new Registration();
                original.setDateOfBirth(LocalDate.of(1987, 6, 9));
                original.setPassportIssueDate(LocalDate.of(2024, 2, 29));
                original.setPassportExpiration(LocalDate.of(2034, 2, 28));

                Document document = new Document();
                mongoConverter.write(original, document);

                Registration restored = mongoConverter.read(Registration.class, document);

                assertEquals(original.getDateOfBirth(),
                                restored.getDateOfBirth());

                assertEquals(original.getPassportIssueDate(),
                                restored.getPassportIssueDate());

                assertEquals(original.getPassportExpiration(),
                                restored.getPassportExpiration());
        }

        @Test
        void shouldReadLegacyTravelerDates() {

                Document document = new Document()
                                .append("dateOfBirth", "November 7, 1990")
                                .append("passportIssueDate", "January 9, 2022")
                                .append("passportExpiration", "January 9, 2032");

                Registration registration = mongoConverter.read(Registration.class, document);

                assertEquals(LocalDate.of(1990, 11, 7),
                                registration.getDateOfBirth());

                assertEquals(LocalDate.of(2022, 1, 9),
                                registration.getPassportIssueDate());

                assertEquals(LocalDate.of(2032, 1, 9),
                                registration.getPassportExpiration());
        }

        @Test
        void shouldReadLegacyGuestDates() {

                Document document = new Document()
                                .append("bringingGuest", true)
                                .append("guest", new Document()
                                                .append("dateOfBirth", "September 22, 1988")
                                                .append("passportIssueDate", "May 18, 2021")
                                                .append("passportExpiration", "May 18, 2031"));

                Registration registration = mongoConverter.read(Registration.class, document);

                Guest guest = registration.getGuest();

                assertNotNull(guest);

                assertEquals(LocalDate.of(1988, 9, 22),
                                guest.getDateOfBirth());

                assertEquals(LocalDate.of(2021, 5, 18),
                                guest.getPassportIssueDate());

                assertEquals(LocalDate.of(2031, 5, 18),
                                guest.getPassportExpiration());
        }

        @Test
        void shouldReadMixedLegacyAndIsoDates() {

                Document document = new Document()
                                .append("dateOfBirth", "November 7, 1990")
                                .append("passportIssueDate", "2022-01-09")
                                .append("passportExpiration", "January 9, 2032")
                                .append("bringingGuest", true)
                                .append("guest", new Document()
                                                .append("dateOfBirth", "1988-09-22")
                                                .append("passportIssueDate", "May 18, 2021")
                                                .append("passportExpiration", "2031-05-18"));

                Registration registration = mongoConverter.read(Registration.class, document);

                assertEquals(LocalDate.of(1990, 11, 7),
                                registration.getDateOfBirth());

                assertEquals(LocalDate.of(2022, 1, 9),
                                registration.getPassportIssueDate());

                assertEquals(LocalDate.of(2032, 1, 9),
                                registration.getPassportExpiration());

                Guest guest = registration.getGuest();

                assertNotNull(guest);

                assertEquals(LocalDate.of(1988, 9, 22),
                                guest.getDateOfBirth());

                assertEquals(LocalDate.of(2021, 5, 18),
                                guest.getPassportIssueDate());

                assertEquals(LocalDate.of(2031, 5, 18),
                                guest.getPassportExpiration());
        }

        @Test
        void shouldNormalizeLegacyDatesWhenWritingMongoDocument() {

                Document legacyDocument = new Document()
                                .append("dateOfBirth", "November 7, 1990")
                                .append("passportIssueDate", "January 9, 2022")
                                .append("passportExpiration", "January 9, 2032")
                                .append("bringingGuest", true)
                                .append("guest", new Document()
                                                .append("dateOfBirth", "September 22, 1988")
                                                .append("passportIssueDate", "May 18, 2021")
                                                .append("passportExpiration", "May 18, 2031"));

                Registration registration = mongoConverter.read(Registration.class, legacyDocument);

                Document normalizedDocument = new Document();

                mongoConverter.write(registration, normalizedDocument);

                assertEquals("1990-11-07",
                                normalizedDocument.getString("dateOfBirth"));

                assertEquals("2022-01-09",
                                normalizedDocument.getString("passportIssueDate"));

                assertEquals("2032-01-09",
                                normalizedDocument.getString("passportExpiration"));

                Document guestDocument = normalizedDocument.get("guest", Document.class);

                assertNotNull(guestDocument);

                assertEquals("1988-09-22",
                                guestDocument.getString("dateOfBirth"));

                assertEquals("2021-05-18",
                                guestDocument.getString("passportIssueDate"));

                assertEquals("2031-05-18",
                                guestDocument.getString("passportExpiration"));
        }
}