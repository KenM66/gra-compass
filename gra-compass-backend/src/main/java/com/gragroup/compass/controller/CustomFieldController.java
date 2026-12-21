package com.gragroup.compass.controller;

import com.gragroup.compass.model.customfield.CustomField;
import com.gragroup.compass.service.CustomFieldService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.NoSuchElementException;
import java.util.Map;
import java.util.List;

@CrossOrigin(origins = "http://localhost:5173")
@RestController
@RequestMapping("/api/trips/{tripId}/custom-fields")
public class CustomFieldController {

    private final CustomFieldService customFieldService;

    public CustomFieldController(
            CustomFieldService customFieldService) {

        this.customFieldService = customFieldService;
    }

    @GetMapping
    public ResponseEntity<List<CustomField>> getCustomFields(
            @PathVariable String tripId) {

        return ResponseEntity.ok(
                customFieldService.getCustomFields(tripId));
    }

    @PostMapping
    public ResponseEntity<?> createCustomField(
            @PathVariable String tripId,
            @RequestBody CustomField field) {

        CustomField createdField = customFieldService.createCustomField(
                tripId,
                field);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(createdField);
    }

    @PutMapping("/{fieldId}")
    public ResponseEntity<?> updateCustomField(
            @PathVariable String tripId,
            @PathVariable String fieldId,
            @RequestBody CustomField field) {

        return ResponseEntity.ok(
                customFieldService.updateCustomField(
                        tripId,
                        fieldId,
                        field));
    }

    @DeleteMapping("/{fieldId}")
    public ResponseEntity<Void> deleteCustomField(
            @PathVariable String tripId,
            @PathVariable String fieldId) {

        customFieldService.deleteCustomField(
                tripId,
                fieldId);

        return ResponseEntity.noContent().build();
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