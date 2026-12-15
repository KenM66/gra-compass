package com.gragroup.compass.controller;

import com.gragroup.compass.model.Trip;
import com.gragroup.compass.service.RegistrationService;
import com.gragroup.compass.service.TripImageService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpMethod;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.io.IOException;
import java.nio.file.NoSuchFileException;
import java.util.NoSuchElementException;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(TripImageController.class)
class TripImageControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private TripImageService tripImageService;

    @MockitoBean
    private RegistrationService registrationService;

    private static final String URL = "/api/trips/trip123/image";

    private final byte[] content = { 1, 2, 3, 4 };

    private MockMultipartFile image;

    private Trip trip;

    @BeforeEach
    void setUp() {

        image = new MockMultipartFile(
                "image",
                "vacation.jpg",
                "image/jpeg",
                content);

        trip = new Trip();
        trip.setId("trip123");
        trip.setName("Cancun Incentive Trip");
        trip.setImageKey("image123.jpg");

        when(registrationService
                .countRegistrationsByTripId("trip123"))
                .thenReturn(12L);

        when(registrationService
                .countTravelersByTripId("trip123"))
                .thenReturn(18L);
    }

    @Test
    void uploadsImageAndReturnsUpdatedTrip()
            throws Exception {

        when(tripImageService.uploadImage(
                eq("trip123"), any()))
                .thenReturn(trip);

        mockMvc.perform(multipart(HttpMethod.PUT, URL)
                .file(image))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value("trip123"))
                .andExpect(jsonPath("$.name")
                        .value("Cancun Incentive Trip"))
                .andExpect(jsonPath("$.imageUrl")
                        .value(URL + "?v=image123.jpg"))
                .andExpect(jsonPath("$.registrationCount")
                        .value(12))
                .andExpect(jsonPath("$.travelerCount")
                        .value(18));
    }

    @Test
    void rejectsInvalidImage() throws Exception {

        when(tripImageService.uploadImage(
                eq("trip123"), any()))
                .thenThrow(new IllegalArgumentException(
                        "Invalid image file."));

        mockMvc.perform(multipart(HttpMethod.PUT, URL)
                .file(image))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message")
                        .value("Invalid image file."));
    }

    @Test
    void rejectsUploadForMissingTrip() throws Exception {

        when(tripImageService.uploadImage(
                eq("trip123"), any()))
                .thenThrow(new NoSuchElementException());

        mockMvc.perform(multipart(HttpMethod.PUT, URL)
                .file(image))
                .andExpect(status().isNotFound());
    }

    @Test
    void rejectsUploadWithoutImage() throws Exception {

        mockMvc.perform(multipart(HttpMethod.PUT, URL))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(tripImageService);
    }

    @Test
    void returnsConflictForConcurrentUpload()
            throws Exception {

        when(tripImageService.uploadImage(
                eq("trip123"), any()))
                .thenThrow(new IllegalStateException(
                        "Trip image changed concurrently. Please retry."));

        mockMvc.perform(multipart(HttpMethod.PUT, URL)
                .file(image))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message")
                        .value("Trip image changed concurrently. Please retry."));
    }

    @Test
    void returnsServerErrorWhenStorageFails()
            throws Exception {

        when(tripImageService.uploadImage(
                eq("trip123"), any()))
                .thenThrow(new IOException());

        mockMvc.perform(multipart(HttpMethod.PUT, URL)
                .file(image))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.message")
                        .value("Unable to access image storage."));
    }

    @Test
    void retrievesJpegImage() throws Exception {

        when(tripImageService.getImage("trip123"))
                .thenReturn(
                        new TripImageService.StoredImage(
                                new ByteArrayResource(content),
                                "image/jpeg"));

        mockMvc.perform(get(URL))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/jpeg"))
                .andExpect(content().bytes(content))
                .andExpect(header().string(
                        "X-Content-Type-Options", "nosniff"));
    }

    @Test
    void retrievesPngImage() throws Exception {

        when(tripImageService.getImage("trip123"))
                .thenReturn(
                        new TripImageService.StoredImage(
                                new ByteArrayResource(content),
                                "image/png"));

        mockMvc.perform(get(URL))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/png"))
                .andExpect(content().bytes(content));
    }

    @Test
    void returnsNotFoundWhenTripHasNoImage()
            throws Exception {

        when(tripImageService.getImage("trip123"))
                .thenThrow(new NoSuchElementException());

        mockMvc.perform(get(URL))
                .andExpect(status().isNotFound());
    }

    @Test
    void returnsNotFoundWhenStoredFileIsMissing()
            throws Exception {

        when(tripImageService.getImage("trip123"))
                .thenThrow(new NoSuchFileException("image.jpg"));

        mockMvc.perform(get(URL))
                .andExpect(status().isNotFound());
    }

    @Test
    void removesImageAndReturnsUpdatedTrip()
            throws Exception {

        trip.setImageKey(null);

        when(tripImageService.removeImage("trip123"))
                .thenReturn(trip);

        mockMvc.perform(delete(URL))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value("trip123"))
                .andExpect(jsonPath("$.imageUrl").doesNotExist())
                .andExpect(jsonPath("$.registrationCount")
                        .value(12))
                .andExpect(jsonPath("$.travelerCount")
                        .value(18));
    }

    @Test
    void returnsNotFoundWhenRemovingImageFromMissingTrip()
            throws Exception {

        when(tripImageService.removeImage("trip123"))
                .thenThrow(new NoSuchElementException());

        mockMvc.perform(delete(URL))
                .andExpect(status().isNotFound());
    }

    @Test
    void returnsConflictForConcurrentRemoval()
            throws Exception {

        when(tripImageService.removeImage("trip123"))
                .thenThrow(new IllegalStateException(
                        "Trip image changed concurrently. Please retry."));

        mockMvc.perform(delete(URL))
                .andExpect(status().isConflict());
    }
}