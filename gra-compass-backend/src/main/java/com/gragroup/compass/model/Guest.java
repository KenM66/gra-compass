package com.gragroup.compass.model;

import com.gragroup.compass.converter.LocalDateStringConverter;
import com.gragroup.compass.model.customfield.CustomFieldAnswer;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.springframework.data.convert.ValueConverter;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
public class Guest {

    private String firstName;
    private String lastName;
    private String preferredName;
    private String email;
    private String phone;
    private String accessibility;
    private String dietaryRequirements;
    private String airport;
    private List<CustomFieldAnswer> customFieldAnswers = new ArrayList<>();

    @ValueConverter(LocalDateStringConverter.class)
    private LocalDate dateOfBirth;

    private String sex;
    private String passportNumber;

    @ValueConverter(LocalDateStringConverter.class)
    private LocalDate passportIssueDate;

    @ValueConverter(LocalDateStringConverter.class)
    private LocalDate passportExpiration;

    private boolean tsaPrecheck;
    private List<ActivitySelection> activities;
}