package com.gragroup.compass.converter;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;

import static org.junit.jupiter.api.Assertions.*;

class LocalDateStringConverterTest {

    private final LocalDateStringConverter converter = new LocalDateStringConverter();

    @Test
    void shouldReadIsoDateString() {
        assertEquals(
                LocalDate.of(2026, 12, 10),
                converter.read("2026-12-10", null));
    }

    @Test
    void shouldWriteIsoDateString() {
        assertEquals(
                "2026-12-10",
                converter.write(LocalDate.of(2026, 12, 10), null));
    }

    @Test
    void shouldReadNullAsNull() {
        assertNull(converter.read(null, null));
    }

    @Test
    void shouldWriteNullAsNull() {
        assertNull(converter.write(null, null));
    }

    @ParameterizedTest
    @ValueSource(strings = { "", " ", "   " })
    void shouldReadBlankStringAsNull(String value) {
        assertNull(converter.read(value, null));
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "not-a-date",
            "12/10/2026",
            "2026-02-30",
            "2026-13-01",
            "2025-02-29"
    })
    void shouldRejectInvalidDates(String value) {
        assertThrows(
                DateTimeParseException.class,
                () -> converter.read(value, null));
    }

    @Test
    void shouldAcceptValidLeapYearDate() {
        assertEquals(
                LocalDate.of(2024, 2, 29),
                converter.read("2024-02-29", null));
    }

    @Test
    void shouldPreserveDateDuringRoundTrip() {
        LocalDate original = LocalDate.of(1987, 6, 9);

        String stored = converter.write(original, null);
        LocalDate restored = converter.read(stored, null);

        assertEquals(original, restored);
    }
}