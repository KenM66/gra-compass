package com.gragroup.compass.controller;

import com.gragroup.compass.model.Trip;
import com.gragroup.compass.service.TripService;
import com.gragroup.compass.service.RegistrationService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import java.util.Optional;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;

import com.gragroup.compass.dto.CreateTripRequest;
import com.gragroup.compass.dto.UpdateTripRequest;

@WebMvcTest(TripController.class)
class TripControllerTest {

        @Autowired
        private MockMvc mockMvc;

        @MockitoBean
        private TripService tripService;

        @MockitoBean
        private RegistrationService registrationService;

        @Test
        void getsAllTrips() throws Exception {
                Trip trip = new Trip();
                trip.setId("trip123");
                trip.setName("Cancun Incentive Trip");
                trip.setDestination("Cancun, Mexico");

                when(tripService.getAllTrips()).thenReturn(List.of(trip));

                when(registrationService.countRegistrationsByTripId("trip123"))
                                .thenReturn(12L);

                when(registrationService.countTravelersByTripId("trip123"))
                                .thenReturn(18L);
                mockMvc.perform(get("/api/trips"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$[0].id").value("trip123"))
                                .andExpect(jsonPath("$[0].name").value("Cancun Incentive Trip"))
                                .andExpect(jsonPath("$[0].destination").value("Cancun, Mexico"))
                                .andExpect(jsonPath("$[0].registrationCount").value(12))
                                .andExpect(jsonPath("$[0].travelerCount").value(18));
        }

        @Test
        void getsTripById() throws Exception {
                Trip trip = new Trip();
                trip.setId("trip123");
                trip.setName("Alaska Adventure");
                trip.setDestination("Alaska, USA");

                when(tripService.getTripById("trip123"))
                                .thenReturn(Optional.of(trip));

                when(registrationService.countRegistrationsByTripId("trip123"))
                                .thenReturn(8L);

                when(registrationService.countTravelersByTripId("trip123"))
                                .thenReturn(11L);

                mockMvc.perform(get("/api/trips/trip123"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.id").value("trip123"))
                                .andExpect(jsonPath("$.name").value("Alaska Adventure"))
                                .andExpect(jsonPath("$.destination").value("Alaska, USA"))
                                .andExpect(jsonPath("$.registrationCount").value(8))
                                .andExpect(jsonPath("$.travelerCount").value(11));
        }

        @Test
        void returnsNotFoundWhenTripDoesNotExist() throws Exception {
                when(tripService.getTripById("missing"))
                                .thenReturn(Optional.empty());

                mockMvc.perform(get("/api/trips/missing"))
                                .andExpect(status().isNotFound());
        }

        @Test
        void createsTrip() throws Exception {
                Trip createdTrip = new Trip();
                createdTrip.setId("trip456");
                createdTrip.setName("Cancun Incentive Trip");
                createdTrip.setDestination("Cancun, Mexico");
                createdTrip.setRegistrationCapacity(250);
                createdTrip.setTravelerCapacity(300);

                when(tripService.createTrip(
                                org.mockito.ArgumentMatchers.any(CreateTripRequest.class)))
                                .thenReturn(createdTrip);

                when(registrationService.countRegistrationsByTripId("trip456"))
                                .thenReturn(0L);

                when(registrationService.countTravelersByTripId("trip456"))
                                .thenReturn(0L);

                mockMvc.perform(post("/api/trips")
                                .contentType("application/json")
                                .content("""
                                                {
                                                  "name": "Cancun Incentive Trip",
                                                  "destination": "Cancun, Mexico",
                                                  "startDate": "2027-03-08",
                                                  "endDate": "2027-03-14",
                                                  "registrationCapacity": 250,
                                                  "travelerCapacity": 300
                                                }
                                                """))
                                .andExpect(status().isCreated())
                                .andExpect(header().string(
                                                "Location",
                                                "/api/trips/trip456"))
                                .andExpect(jsonPath("$.id").value("trip456"))
                                .andExpect(jsonPath("$.name").value("Cancun Incentive Trip"))
                                .andExpect(jsonPath("$.destination").value("Cancun, Mexico"))
                                .andExpect(jsonPath("$.registrationCount").value(0))
                                .andExpect(jsonPath("$.travelerCount").value(0))
                                .andExpect(jsonPath("$.registrationCapacity").value(250))
                                .andExpect(jsonPath("$.travelerCapacity").value(300));

                org.mockito.Mockito.verify(registrationService)
                                .countRegistrationsByTripId("trip456");

                org.mockito.Mockito.verify(registrationService)
                                .countTravelersByTripId("trip456");
        }

        @Test
        void rejectsCreateTripWithMissingRequiredFields() throws Exception {
                mockMvc.perform(post("/api/trips")
                                .contentType("application/json")
                                .content("""
                                                {
                                                  "name": "",
                                                  "destination": "",
                                                  "registrationCapacity": -1,
                                                  "travelerCapacity": -1
                                                }
                                                """))
                                .andExpect(status().isBadRequest());

                org.mockito.Mockito.verify(
                                tripService,
                                org.mockito.Mockito.never())
                                .createTrip(org.mockito.ArgumentMatchers.any(CreateTripRequest.class));
        }

        @Test
        void updatesTrip() throws Exception {
                Trip existingTrip = new Trip();
                existingTrip.setId("trip123");
                existingTrip.setName("Old Trip Name");

                Trip updatedTrip = new Trip();
                updatedTrip.setId("trip123");
                updatedTrip.setName("Updated Trip Name");
                updatedTrip.setDestination("Orlando, Florida");
                updatedTrip.setRegistrationCapacity(250);
                updatedTrip.setTravelerCapacity(300);

                when(tripService.getTripById("trip123"))
                                .thenReturn(Optional.of(existingTrip));

                when(tripService.updateTrip(
                                org.mockito.ArgumentMatchers.any(Trip.class),
                                org.mockito.ArgumentMatchers.any(UpdateTripRequest.class)))
                                .thenReturn(updatedTrip);

                when(registrationService.countRegistrationsByTripId("trip123"))
                                .thenReturn(22L);

                when(registrationService.countTravelersByTripId("trip123"))
                                .thenReturn(35L);

                mockMvc.perform(put("/api/trips/trip123")
                                .contentType("application/json")
                                .content("""
                                                {
                                                  "name": "Updated Trip Name",
                                                  "destination": "Orlando, Florida",
                                                  "startDate": "2027-05-10",
                                                  "endDate": "2027-05-15",
                                                  "registrationCapacity": 250,
                                                  "travelerCapacity": 300
                                                }
                                                """))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.id").value("trip123"))
                                .andExpect(jsonPath("$.name").value("Updated Trip Name"))
                                .andExpect(jsonPath("$.destination").value("Orlando, Florida"))
                                .andExpect(jsonPath("$.registrationCount").value(22))
                                .andExpect(jsonPath("$.travelerCount").value(35))
                                .andExpect(jsonPath("$.registrationCapacity").value(250))
                                .andExpect(jsonPath("$.travelerCapacity").value(300));
        }

        @Test
        void returnsNotFoundWhenUpdatingMissingTrip() throws Exception {
                when(tripService.getTripById("missing"))
                                .thenReturn(Optional.empty());

                mockMvc.perform(put("/api/trips/missing")
                                .contentType("application/json")
                                .content("""
                                                {
                                                  "name": "Updated Trip Name",
                                                  "destination": "Orlando, Florida",
                                                  "startDate": "2027-05-10",
                                                  "endDate": "2027-05-15"
                                                }
                                                """))
                                .andExpect(status().isNotFound());
        }

        @Test
        void returnsNotFoundWhenPausingRegistrationsForMissingTrip() throws Exception {
                when(tripService.getTripById("missing"))
                                .thenReturn(Optional.empty());

                mockMvc.perform(put("/api/trips/missing/pause-registrations"))
                                .andExpect(status().isNotFound());

                org.mockito.Mockito.verify(
                                tripService,
                                org.mockito.Mockito.never())
                                .pauseRegistrations(org.mockito.ArgumentMatchers.any(Trip.class));
        }

        @Test
        void returnsNotFoundWhenResumingRegistrationsForMissingTrip() throws Exception {
                when(tripService.getTripById("missing"))
                                .thenReturn(Optional.empty());

                mockMvc.perform(put("/api/trips/missing/resume-registrations"))
                                .andExpect(status().isNotFound());

                org.mockito.Mockito.verify(
                                tripService,
                                org.mockito.Mockito.never())
                                .resumeRegistrations(org.mockito.ArgumentMatchers.any(Trip.class));
        }

        @Test
        void pausesRegistrations() throws Exception {
                Trip existingTrip = new Trip();
                existingTrip.setId("trip123");
                existingTrip.setRegistrationsPaused(false);

                Trip pausedTrip = new Trip();
                pausedTrip.setId("trip123");
                pausedTrip.setRegistrationsPaused(true);
                pausedTrip.setRegistrationCapacity(250);
                pausedTrip.setTravelerCapacity(300);

                when(tripService.getTripById("trip123"))
                                .thenReturn(Optional.of(existingTrip));

                when(tripService.pauseRegistrations(existingTrip))
                                .thenReturn(pausedTrip);

                when(registrationService.countRegistrationsByTripId("trip123"))
                                .thenReturn(22L);

                when(registrationService.countTravelersByTripId("trip123"))
                                .thenReturn(35L);

                mockMvc.perform(put("/api/trips/trip123/pause-registrations"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.id").value("trip123"))
                                .andExpect(jsonPath("$.registrationsPaused").value(true))
                                .andExpect(jsonPath("$.registrationCount").value(22))
                                .andExpect(jsonPath("$.travelerCount").value(35))
                                .andExpect(jsonPath("$.registrationCapacity").value(250))
                                .andExpect(jsonPath("$.travelerCapacity").value(300));
        }

        @Test
        void resumesRegistrations() throws Exception {
                Trip existingTrip = new Trip();
                existingTrip.setId("trip123");
                existingTrip.setRegistrationsPaused(true);

                Trip resumedTrip = new Trip();
                resumedTrip.setId("trip123");
                resumedTrip.setRegistrationsPaused(false);
                resumedTrip.setRegistrationCapacity(250);
                resumedTrip.setTravelerCapacity(300);

                when(tripService.getTripById("trip123"))
                                .thenReturn(Optional.of(existingTrip));

                when(tripService.resumeRegistrations(existingTrip))
                                .thenReturn(resumedTrip);

                when(registrationService.countRegistrationsByTripId("trip123"))
                                .thenReturn(22L);

                when(registrationService.countTravelersByTripId("trip123"))
                                .thenReturn(35L);

                mockMvc.perform(put("/api/trips/trip123/resume-registrations"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.id").value("trip123"))
                                .andExpect(jsonPath("$.registrationsPaused").value(false))
                                .andExpect(jsonPath("$.registrationCount").value(22))
                                .andExpect(jsonPath("$.travelerCount").value(35))
                                .andExpect(jsonPath("$.registrationCapacity").value(250))
                                .andExpect(jsonPath("$.travelerCapacity").value(300));
        }

        @Test
        void deletesTrip() throws Exception {

                when(tripService.deleteTrip("trip123"))
                                .thenReturn(true);

                mockMvc.perform(delete("/api/trips/trip123"))
                                .andExpect(status().isNoContent());

                org.mockito.Mockito.verify(tripService)
                                .deleteTrip("trip123");

                org.mockito.Mockito.verify(
                                tripService, org.mockito.Mockito.never())
                                .getTripById("trip123");
        }

        @Test
        void returnsNotFoundWhenDeletingMissingTrip() throws Exception {

                when(tripService.deleteTrip("missing"))
                                .thenReturn(false);

                mockMvc.perform(delete("/api/trips/missing"))
                                .andExpect(status().isNotFound());

                org.mockito.Mockito.verify(tripService)
                                .deleteTrip("missing");

                org.mockito.Mockito.verify(
                                tripService, org.mockito.Mockito.never())
                                .getTripById("missing");
        }

        @Test
        void rejectsCreateTripWhenEndDateIsBeforeStartDate() throws Exception {
                mockMvc.perform(post("/api/trips")
                                .contentType("application/json")
                                .content("""
                                                {
                                                  "name": "Backwards Trip",
                                                  "destination": "Somewhere",
                                                  "startDate": "2027-03-14",
                                                  "endDate": "2027-03-08",
                                                  "registrationCapacity": 100,
                                                  "travelerCapacity": 100
                                                }
                                                """))
                                .andExpect(status().isBadRequest());

                org.mockito.Mockito.verify(
                                tripService,
                                org.mockito.Mockito.never())
                                .createTrip(org.mockito.ArgumentMatchers.any(CreateTripRequest.class));
        }

        @Test
        void returnsImageUrlWhenTripHasImage() throws Exception {
                Trip trip = new Trip();
                trip.setId("trip123");
                trip.setImageKey("image123.jpg");

                when(tripService.getTripById("trip123"))
                                .thenReturn(Optional.of(trip));

                mockMvc.perform(get("/api/trips/trip123"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.imageUrl")
                                                .value("/api/trips/trip123/image?v=image123.jpg"));
        }

        @Test
        void returnsNoImageUrlWhenTripHasNoImage() throws Exception {
                Trip trip = new Trip();
                trip.setId("trip123");

                when(tripService.getTripById("trip123"))
                                .thenReturn(Optional.of(trip));

                mockMvc.perform(get("/api/trips/trip123"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.imageUrl").doesNotExist());
        }

        @Test
        void returnsImageUrlsInTripList() throws Exception {
                Trip tripWithImage = new Trip();
                tripWithImage.setId("trip123");
                tripWithImage.setImageKey("image123.jpg");

                Trip tripWithoutImage = new Trip();
                tripWithoutImage.setId("trip456");

                when(tripService.getAllTrips())
                                .thenReturn(List.of(tripWithImage, tripWithoutImage));

                mockMvc.perform(get("/api/trips"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$[0].imageUrl")
                                                .value("/api/trips/trip123/image?v=image123.jpg"))
                                .andExpect(jsonPath("$[1].imageUrl").doesNotExist());
        }
}