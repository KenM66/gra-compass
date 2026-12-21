package com.gragroup.compass.controller;

import com.gragroup.compass.model.customfield.CustomFieldAnswer;
import com.gragroup.compass.service.CustomFieldAnswerService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;

@CrossOrigin(origins = "http://localhost:5173")
@RestController
@RequestMapping("/api/trips/{tripId}/registrations/{travelerNumber}")
public class CustomFieldAnswerController {

    private final CustomFieldAnswerService answerService;

    public CustomFieldAnswerController(
            CustomFieldAnswerService answerService) {

        this.answerService = answerService;
    }

    @PutMapping("/custom-field-answers")
    public ResponseEntity<?> saveTravelerAnswers(
            @PathVariable String tripId,
            @PathVariable int travelerNumber,
            @RequestBody List<CustomFieldAnswer> answers) {

        return ResponseEntity.ok(
                answerService.saveTravelerAnswers(
                        tripId,
                        travelerNumber,
                        answers));
    }

    @PutMapping("/guest/custom-field-answers")
    public ResponseEntity<?> saveGuestAnswers(
            @PathVariable String tripId,
            @PathVariable int travelerNumber,
            @RequestBody List<CustomFieldAnswer> answers) {

        return ResponseEntity.ok(
                answerService.saveGuestAnswers(
                        tripId,
                        travelerNumber,
                        answers));
    }

    @ExceptionHandler(NoSuchElementException.class)
    public ResponseEntity<Map<String, String>> handleNotFound(
            NoSuchElementException exception) {

        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of(
                        "message", exception.getMessage()));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> handleBadRequest(
            IllegalArgumentException exception) {

        return ResponseEntity.badRequest()
                .body(Map.of(
                        "message", exception.getMessage()));
    }

    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity<Map<String, String>> handleConflict(
            IllegalStateException exception) {

        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of(
                        "message", exception.getMessage()));
    }
}