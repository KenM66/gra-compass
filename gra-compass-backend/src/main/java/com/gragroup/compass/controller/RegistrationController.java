package com.gragroup.compass.controller;

import com.gragroup.compass.model.Registration;
import com.gragroup.compass.service.RegistrationService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import com.gragroup.compass.service.GuestActivityReservationRetryService;

import java.util.List;
import java.util.NoSuchElementException;
import org.springframework.http.HttpStatus;
import com.gragroup.compass.service.TravelerActivityReservationRetryService;
import com.gragroup.compass.service.RegistrationActivationService;
import org.springframework.dao.DataAccessException;
import com.mongodb.MongoException;
import java.util.Map;
import com.gragroup.compass.service.RegistrationCreationService;
import java.net.URI;

@CrossOrigin(origins = "http://localhost:5173")
@RestController
@RequestMapping("/api/trips/{tripId}/registrations")
public class RegistrationController {

    private final RegistrationService registrationService;
    private final GuestActivityReservationRetryService guestActivityReservationRetryService;
    private final TravelerActivityReservationRetryService travelerActivityReservationRetryService;
    private final RegistrationActivationService registrationActivationService;
    private final RegistrationCreationService registrationCreationService;

    public RegistrationController(
            RegistrationService registrationService,
            GuestActivityReservationRetryService guestActivityReservationRetryService,
            TravelerActivityReservationRetryService travelerActivityReservationRetryService,
            RegistrationActivationService registrationActivationService,
            RegistrationCreationService registrationCreationService) {

        this.registrationService = registrationService;
        this.guestActivityReservationRetryService = guestActivityReservationRetryService;
        this.travelerActivityReservationRetryService = travelerActivityReservationRetryService;
        this.registrationActivationService = registrationActivationService;
        this.registrationCreationService = registrationCreationService;
    }

    @PostMapping
    public ResponseEntity<?> createRegistration(
            @PathVariable String tripId) {

        try {
            Registration registration = registrationCreationService.createManualRegistration(tripId);

            URI location = URI.create(
                    "/api/trips/" + tripId
                            + "/registrations/"
                            + registration.getTravelerNumber());

            return ResponseEntity.created(location)
                    .body(registration);

        } catch (NoSuchElementException exception) {
            return ResponseEntity.notFound().build();

        } catch (IllegalStateException exception) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", exception.getMessage()));
        }
    }

    @GetMapping
    public List<Registration> getRegistrationsByTripId(
            @PathVariable String tripId) {

        return registrationService.getRegistrationsByTripId(tripId);
    }

    @GetMapping("/{travelerNumber}")
    public ResponseEntity<Registration> getRegistrationByTravelerNumber(
            @PathVariable String tripId,
            @PathVariable int travelerNumber) {

        return registrationService
                .getRegistrationByTravelerNumber(tripId, travelerNumber)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PutMapping("/{travelerNumber}")
    public ResponseEntity<Registration> updateRegistration(
            @PathVariable String tripId,
            @PathVariable int travelerNumber,
            @RequestBody Registration updatedRegistration) {

        try {
            return registrationService
                    .updateRegistration(tripId, travelerNumber, updatedRegistration)
                    .map(ResponseEntity::ok)
                    .orElseGet(() -> ResponseEntity.notFound().build());

        } catch (IllegalArgumentException exception) {
            return ResponseEntity.badRequest().build();
        }
    }

    @PutMapping("/{travelerNumber}/deactivate")
    public ResponseEntity<?> deactivateTraveler(
            @PathVariable String tripId,
            @PathVariable int travelerNumber) {

        try {
            Registration registration = registrationActivationService.deactivateTraveler(
                    tripId, travelerNumber);

            return ResponseEntity.ok(registration);

        } catch (NoSuchElementException exception) {
            return ResponseEntity.notFound().build();

        } catch (IllegalStateException exception) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", exception.getMessage()));
        }
    }

    @PutMapping("/{travelerNumber}/reactivate")
    public ResponseEntity<?> reactivateTraveler(
            @PathVariable String tripId,
            @PathVariable int travelerNumber) {

        try {
            Registration registration = registrationActivationService.reactivateTraveler(
                    tripId, travelerNumber);

            return ResponseEntity.ok(registration);

        } catch (NoSuchElementException exception) {
            return ResponseEntity.notFound().build();
        }
    }

    @PutMapping("/{travelerNumber}/activities/{activityId}/sessions/{sessionId}")
    public ResponseEntity<Registration> reserveTravelerActivity(
            @PathVariable String tripId,
            @PathVariable int travelerNumber,
            @PathVariable String activityId,
            @PathVariable int sessionId) {

        try {
            Registration registration = travelerActivityReservationRetryService.reserveTravelerActivity(
                    tripId, travelerNumber, activityId, sessionId);

            return ResponseEntity.ok(registration);

        } catch (NoSuchElementException exception) {
            return ResponseEntity.notFound().build();

        } catch (IllegalArgumentException exception) {
            return ResponseEntity.badRequest().build();

        } catch (IllegalStateException exception) {
            return ResponseEntity.status(HttpStatus.CONFLICT).build();
        }
    }

    @PutMapping("/{travelerNumber}/guest/activities/{activityId}/sessions/{sessionId}")
    public ResponseEntity<Registration> reserveGuestActivity(
            @PathVariable String tripId,
            @PathVariable int travelerNumber,
            @PathVariable String activityId,
            @PathVariable int sessionId) {

        try {
            Registration registration = guestActivityReservationRetryService.reserveGuestActivity(
                    tripId, travelerNumber, activityId, sessionId);

            return ResponseEntity.ok(registration);

        } catch (NoSuchElementException exception) {
            return ResponseEntity.notFound().build();

        } catch (IllegalArgumentException exception) {
            return ResponseEntity.badRequest().build();

        } catch (IllegalStateException exception) {
            return ResponseEntity.status(HttpStatus.CONFLICT).build();
        }
    }

    @DeleteMapping("/{travelerNumber}/activities/{activityId}/sessions/{sessionId}")
    public ResponseEntity<Registration> cancelTravelerActivity(
            @PathVariable String tripId,
            @PathVariable int travelerNumber,
            @PathVariable String activityId,
            @PathVariable int sessionId) {

        try {
            Registration registration = travelerActivityReservationRetryService.cancelTravelerActivity(
                    tripId, travelerNumber, activityId, sessionId);

            return ResponseEntity.ok(registration);

        } catch (NoSuchElementException exception) {
            return ResponseEntity.notFound().build();

        } catch (IllegalArgumentException exception) {
            return ResponseEntity.badRequest().build();

        } catch (IllegalStateException exception) {
            return ResponseEntity.status(HttpStatus.CONFLICT).build();
        }
    }

    @DeleteMapping("/{travelerNumber}/guest/activities/{activityId}/sessions/{sessionId}")
    public ResponseEntity<Registration> cancelGuestActivity(
            @PathVariable String tripId,
            @PathVariable int travelerNumber,
            @PathVariable String activityId,
            @PathVariable int sessionId) {

        try {
            Registration registration = guestActivityReservationRetryService.cancelGuestActivity(
                    tripId, travelerNumber, activityId, sessionId);

            return ResponseEntity.ok(registration);

        } catch (NoSuchElementException exception) {
            return ResponseEntity.notFound().build();

        } catch (IllegalArgumentException exception) {
            return ResponseEntity.badRequest().build();

        } catch (IllegalStateException exception) {
            return ResponseEntity.status(HttpStatus.CONFLICT).build();
        }
    }

    @PutMapping("/{travelerNumber}/activities/{activityId}/sessions/{currentSessionId}/switch/{newSessionId}")
    public ResponseEntity<Registration> switchTravelerActivitySession(
            @PathVariable String tripId,
            @PathVariable int travelerNumber,
            @PathVariable String activityId,
            @PathVariable int currentSessionId,
            @PathVariable int newSessionId) {

        try {
            Registration registration = travelerActivityReservationRetryService
                    .switchTravelerActivitySession(
                            tripId,
                            travelerNumber,
                            activityId,
                            currentSessionId,
                            newSessionId);

            return ResponseEntity.ok(registration);

        } catch (NoSuchElementException exception) {
            return ResponseEntity.notFound().build();

        } catch (IllegalArgumentException exception) {
            return ResponseEntity.badRequest().build();

        } catch (IllegalStateException exception) {
            return ResponseEntity.status(HttpStatus.CONFLICT).build();
        }
    }

    @PutMapping("/{travelerNumber}/guest/activities/{activityId}/sessions/{currentSessionId}/switch/{newSessionId}")
    public ResponseEntity<Registration> switchGuestActivitySession(
            @PathVariable String tripId,
            @PathVariable int travelerNumber,
            @PathVariable String activityId,
            @PathVariable int currentSessionId,
            @PathVariable int newSessionId) {

        try {
            Registration registration = guestActivityReservationRetryService
                    .switchGuestActivitySession(
                            tripId,
                            travelerNumber,
                            activityId,
                            currentSessionId,
                            newSessionId);

            return ResponseEntity.ok(registration);

        } catch (NoSuchElementException exception) {
            return ResponseEntity.notFound().build();

        } catch (IllegalArgumentException exception) {
            return ResponseEntity.badRequest().build();

        } catch (IllegalStateException exception) {
            return ResponseEntity.status(HttpStatus.CONFLICT).build();
        }
    }

    @ExceptionHandler(DataAccessException.class)
    public ResponseEntity<Map<String, String>> handleDataAccessException(
            DataAccessException exception) {

        Throwable cause = exception;

        while (cause != null) {
            if (cause instanceof MongoException mongoException
                    && mongoException.getCode() == 112) {

                return ResponseEntity.status(HttpStatus.CONFLICT)
                        .body(Map.of(
                                "message",
                                "Registration changed concurrently. Please retry."));
            }

            cause = cause.getCause();
        }

        throw exception;
    }

}