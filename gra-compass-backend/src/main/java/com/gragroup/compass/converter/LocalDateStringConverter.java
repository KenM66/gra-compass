package com.gragroup.compass.converter;

import org.springframework.data.convert.PropertyValueConverter;
import org.springframework.data.convert.ValueConversionContext;
import org.springframework.data.mongodb.core.mapping.MongoPersistentProperty;

import java.time.LocalDate;

public class LocalDateStringConverter implements
        PropertyValueConverter<LocalDate, String, ValueConversionContext<MongoPersistentProperty>> {

    @Override
    public LocalDate read(
            String value,
            ValueConversionContext<MongoPersistentProperty> context) {

        if (value == null || value.isBlank()) {
            return null;
        }

        return LocalDate.parse(value);
    }

    @Override
    public String write(
            LocalDate value,
            ValueConversionContext<MongoPersistentProperty> context) {

        return value == null ? null : value.toString();
    }
}