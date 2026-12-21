package com.gragroup.compass.model;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.util.List;

import java.time.LocalDate;
import org.springframework.data.convert.ValueConverter;
import com.gragroup.compass.converter.LocalDateStringConverter;
import com.fasterxml.jackson.annotation.JsonProperty;
import org.springframework.data.mongodb.core.mapping.Field;
import org.springframework.data.mongodb.core.index.CompoundIndex;

import com.gragroup.compass.model.customfield.CustomFieldAnswer;
import java.util.ArrayList;

@Getter
@Setter
@NoArgsConstructor
@Document(collection = "registrations")
@CompoundIndex(name = "unique_trip_traveler_number", def = "{'tripId': 1, 'travelerNumber': 1}", unique = true)

public class Registration {

    @Id
    private String id;

    private String tripId;
    private int travelerNumber;
    @Field("isActive")
    @JsonProperty("isActive")
    private boolean active = true;

    private String firstName;
    private String lastName;
    private String preferredName;
    private String email;
    private String phone;

    @ValueConverter(LocalDateStringConverter.class)
    private LocalDate dateOfBirth;

    private Address address;

    private boolean tsaPrecheck;
    private String passportNumber;
    @ValueConverter(LocalDateStringConverter.class)
    private LocalDate passportIssueDate;

    @ValueConverter(LocalDateStringConverter.class)
    private LocalDate passportExpiration;
    private String airport;
    private String sex;

    private boolean bringingGuest;
    private Guest guest;

    private EmergencyContact emergencyContact;

    private String accessibility;
    private String dietaryRequirements;

    private List<ActivitySelection> activities;
    private List<CustomFieldAnswer> customFieldAnswers = new ArrayList<>();

    private String role;
}