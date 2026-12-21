package com.gragroup.compass.dto;

import com.gragroup.compass.model.Trip;
import com.gragroup.compass.model.customfield.CustomField;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
public class TripResponse {

    private String id;

    private String name;
    private String imageUrl;
    private String destination;

    private LocalDate startDate;
    private LocalDate endDate;

    private int registrationCount;
    private int registrationCapacity;
    private int travelerCount;
    private int travelerCapacity;

    private LocalDate registrationCloseDate;
    private boolean registrationsPaused;
    private List<CustomField> customFields = new ArrayList<>();

    public static TripResponse from(Trip trip) {
        TripResponse response = new TripResponse();

        response.setId(trip.getId());
        response.setName(trip.getName());
        response.setDestination(trip.getDestination());
        if (trip.getImageKey() != null) {
            response.setImageUrl(
                    "/api/trips/" + trip.getId() + "/image?v=" + trip.getImageKey());
        }
        response.setStartDate(trip.getStartDate());
        response.setEndDate(trip.getEndDate());
        response.setRegistrationCapacity(trip.getRegistrationCapacity());
        response.setTravelerCapacity(trip.getTravelerCapacity());
        response.setRegistrationCloseDate(trip.getRegistrationCloseDate());
        response.setRegistrationsPaused(trip.isRegistrationsPaused());
        response.setCustomFields(
                trip.getCustomFields() == null
                        ? new ArrayList<>()
                        : new ArrayList<>(trip.getCustomFields()));
        return response;
    }
}