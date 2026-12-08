
package com.gragroup.compass.controller;

import com.gragroup.compass.model.Trip;
import com.gragroup.compass.service.TripService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import com.gragroup.compass.dto.CreateTripRequest;
import com.gragroup.compass.dto.UpdateTripRequest;
import com.gragroup.compass.dto.TripResponse;
import jakarta.validation.Valid;

import java.util.List;
import java.net.URI;
import com.gragroup.compass.service.RegistrationService;

@CrossOrigin(origins = "http://localhost:5173")
@RestController
@RequestMapping("/api/trips")
public class TripController {

        private final TripService tripService;
        private final RegistrationService registrationService;

        public TripController(
                        TripService tripService,
                        RegistrationService registrationService) {
                this.tripService = tripService;
                this.registrationService = registrationService;
        }

        private TripResponse buildTripResponse(Trip trip) {
                TripResponse response = TripResponse.from(trip);

                response.setRegistrationCount(
                                Math.toIntExact(
                                                registrationService.countRegistrationsByTripId(
                                                                trip.getId())));

                response.setTravelerCount(
                                Math.toIntExact(
                                                registrationService.countTravelersByTripId(
                                                                trip.getId())));

                return response;
        }

        @GetMapping
        public List<TripResponse> getAllTrips() {
                return tripService.getAllTrips()
                                .stream()
                                .map(this::buildTripResponse)
                                .toList();
        }

        @GetMapping("/{id}")
        public ResponseEntity<TripResponse> getTripById(@PathVariable String id) {
                return tripService.getTripById(id)
                                .map(this::buildTripResponse)
                                .map(ResponseEntity::ok)
                                .orElseGet(() -> ResponseEntity.notFound().build());
        }

        @PostMapping
        public ResponseEntity<TripResponse> createTrip(
                        @Valid @RequestBody CreateTripRequest request) {

                Trip createdTrip = tripService.createTrip(request);

                URI location = URI.create("/api/trips/" + createdTrip.getId());

                return ResponseEntity.created(location)
                                .body(buildTripResponse(createdTrip));
        }

        @PutMapping("/{id}")
        public ResponseEntity<TripResponse> updateTrip(
                        @PathVariable String id,
                        @Valid @RequestBody UpdateTripRequest request) {

                return tripService.getTripById(id)
                                .map(existingTrip -> tripService.updateTrip(existingTrip, request))
                                .map(this::buildTripResponse)
                                .map(ResponseEntity::ok)
                                .orElseGet(() -> ResponseEntity.notFound().build());
        }

        @PutMapping("/{id}/pause-registrations")
        public ResponseEntity<TripResponse> pauseRegistrations(
                        @PathVariable String id) {

                return tripService.getTripById(id)
                                .map(tripService::pauseRegistrations)
                                .map(this::buildTripResponse)
                                .map(ResponseEntity::ok)
                                .orElseGet(() -> ResponseEntity.notFound().build());
        }

        @PutMapping("/{id}/resume-registrations")
        public ResponseEntity<TripResponse> resumeRegistrations(
                        @PathVariable String id) {

                return tripService.getTripById(id)
                                .map(tripService::resumeRegistrations)
                                .map(this::buildTripResponse)
                                .map(ResponseEntity::ok)
                                .orElseGet(() -> ResponseEntity.notFound().build());
        }

        @DeleteMapping("/{id}")
        public ResponseEntity<Void> deleteTrip(@PathVariable String id) {
                if (tripService.getTripById(id).isEmpty()) {
                        return ResponseEntity.notFound().build();
                }

                tripService.deleteTrip(id);

                return ResponseEntity.noContent().build();
        }
}