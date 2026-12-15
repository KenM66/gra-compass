package com.gragroup.compass.controller;

import com.gragroup.compass.dto.TripResponse;
import com.gragroup.compass.model.Trip;
import com.gragroup.compass.service.RegistrationService;
import com.gragroup.compass.service.TripImageService;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

import java.io.IOException;
import java.nio.file.NoSuchFileException;
import java.util.Map;
import java.util.NoSuchElementException;

@CrossOrigin(origins = "http://localhost:5173")
@RestController
@RequestMapping("/api/trips/{id}/image")
public class TripImageController {

    private final TripImageService tripImageService;
    private final RegistrationService registrationService;

    public TripImageController(
            TripImageService tripImageService,
            RegistrationService registrationService) {

        this.tripImageService = tripImageService;
        this.registrationService = registrationService;
    }

    @PutMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<TripResponse> uploadImage(
            @PathVariable String id,
            @RequestParam("image") MultipartFile image)
            throws IOException {

        Trip trip = tripImageService.uploadImage(id, image);

        return ResponseEntity.ok(buildTripResponse(trip));
    }

    @GetMapping
    public ResponseEntity<Resource> getImage(
            @PathVariable String id) throws IOException {

        var image = tripImageService.getImage(id);

        return ResponseEntity.ok()
                .contentType(
                        MediaType.parseMediaType(
                                image.contentType()))
                .cacheControl(CacheControl.noCache())
                .header("X-Content-Type-Options", "nosniff")
                .body(image.resource());
    }

    @DeleteMapping
    public ResponseEntity<TripResponse> removeImage(
            @PathVariable String id) {

        Trip trip = tripImageService.removeImage(id);

        return ResponseEntity.ok(buildTripResponse(trip));
    }

    private TripResponse buildTripResponse(Trip trip) {

        TripResponse response = TripResponse.from(trip);

        response.setRegistrationCount(
                Math.toIntExact(
                        registrationService
                                .countRegistrationsByTripId(
                                        trip.getId())));

        response.setTravelerCount(
                Math.toIntExact(
                        registrationService
                                .countTravelersByTripId(
                                        trip.getId())));

        return response;
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> handleInvalidImage(
            IllegalArgumentException exception) {

        return ResponseEntity.badRequest()
                .body(Map.of("message", exception.getMessage()));
    }

    @ExceptionHandler({
            NoSuchElementException.class,
            NoSuchFileException.class
    })
    public ResponseEntity<Map<String, String>> handleNotFound(
            Exception exception) {

        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of(
                        "message", "Trip or image not found."));
    }

    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity<Map<String, String>> handleConflict(
            IllegalStateException exception) {

        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of("message", exception.getMessage()));
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<Map<String, String>> handleOversizedImage(
            MaxUploadSizeExceededException exception) {

        return ResponseEntity.status(413)
                .body(Map.of(
                        "message", "Image cannot exceed 5 MB."));
    }

    @ExceptionHandler(IOException.class)
    public ResponseEntity<Map<String, String>> handleStorageFailure(
            IOException exception) {

        return ResponseEntity
                .status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of(
                        "message", "Unable to access image storage."));
    }
}