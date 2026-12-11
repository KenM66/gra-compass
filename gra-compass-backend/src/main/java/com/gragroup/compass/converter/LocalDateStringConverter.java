package com.gragroup.compass.converter;

import org.springframework.data.convert.PropertyValueConverter;
import org.springframework.data.convert.ValueConversionContext;
import org.springframework.data.mongodb.core.mapping.MongoPersistentProperty;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.time.format.ResolverStyle;
import java.util.Locale;

public class LocalDateStringConverter implements
        PropertyValueConverter<LocalDate, String, ValueConversionContext<MongoPersistentProperty>> {

    private static final DateTimeFormatter LEGACY_DATE_FORMATTER = DateTimeFormatter
            .ofPattern("MMMM d, uuuu", Locale.ENGLISH)
            .withResolverStyle(ResolverStyle.STRICT);

    @Override
    public LocalDate read(
            String value,
            ValueConversionContext<MongoPersistentProperty> context) {

        if (value == null || value.isBlank()) {
            return null;
        }

        try {
            return LocalDate.parse(value);
        } catch (DateTimeParseException exception) {
            return LocalDate.parse(value, LEGACY_DATE_FORMATTER);
        }
    }

    @Override
    public String write(
            LocalDate value,
            ValueConversionContext<MongoPersistentProperty> context) {

        return value == null ? null : value.toString();
    }
}