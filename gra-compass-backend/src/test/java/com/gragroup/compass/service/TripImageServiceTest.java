package com.gragroup.compass.service;

import com.gragroup.compass.model.Trip;
import com.gragroup.compass.repository.TripRepository;
import com.gragroup.compass.storage.TripImageStorage;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.mock.web.MockMultipartFile;

import java.io.IOException;
import java.util.NoSuchElementException;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class TripImageServiceTest {

    private TripRepository tripRepository;
    private TripImageStorage storage;
    private TripImageValidator validator;
    private MongoTemplate mongoTemplate;

    private TripImageService service;

    private Trip trip;

    private final byte[] content = { 1, 2, 3 };

    private final MockMultipartFile file = new MockMultipartFile(
            "image",
            "vacation.jpg",
            "image/jpeg",
            content);

    @BeforeEach
    void setUp() {

        tripRepository = mock(TripRepository.class);
        storage = mock(TripImageStorage.class);
        validator = mock(TripImageValidator.class);
        mongoTemplate = mock(MongoTemplate.class);

        service = new TripImageService(
                tripRepository,
                storage,
                validator,
                mongoTemplate);

        trip = new Trip();
        trip.setId("trip123");

        when(tripRepository.findById("trip123"))
                .thenReturn(Optional.of(trip));
    }

    private void mockValidImage() throws IOException {

        when(validator.validate(file))
                .thenReturn(
                        new TripImageValidator.ValidatedImage(
                                content,
                                "jpg"));
    }

    private void mockSuccessfulUpdate() {

        when(mongoTemplate.findAndModify(
                any(Query.class),
                any(Update.class),
                any(FindAndModifyOptions.class),
                eq(Trip.class)))
                .thenAnswer(invocation -> {

                    Update update = invocation.getArgument(1);

                    Trip updatedTrip = new Trip();
                    updatedTrip.setId("trip123");

                    var fields = update.getUpdateObject()
                            .get("$set", org.bson.Document.class);

                    if (fields != null) {
                        updatedTrip.setImageKey(
                                fields.getString("imageKey"));
                    }

                    return updatedTrip;
                });
    }

    @Test
    void uploadsImageForTrip() throws Exception {

        mockValidImage();
        mockSuccessfulUpdate();

        Trip result = service.uploadImage("trip123", file);

        assertNotNull(result.getImageKey());
        assertTrue(result.getImageKey().endsWith(".jpg"));

        verify(storage).store(
                eq(result.getImageKey()),
                aryEqContent());

        verify(storage, never()).delete(anyString());
    }

    private byte[] aryEqContent() {
        return org.mockito.AdditionalMatchers.aryEq(content);
    }

    @Test
    void replacesExistingImage() throws Exception {

        trip.setImageKey("old.jpg");

        mockValidImage();
        mockSuccessfulUpdate();

        Trip result = service.uploadImage("trip123", file);

        assertNotEquals("old.jpg", result.getImageKey());

        var order = inOrder(storage, mongoTemplate);

        order.verify(storage).store(
                eq(result.getImageKey()),
                any(byte[].class));

        order.verify(mongoTemplate).findAndModify(
                any(Query.class),
                any(Update.class),
                any(FindAndModifyOptions.class),
                eq(Trip.class));

        order.verify(storage).delete("old.jpg");
    }

    @Test
    void rejectsUploadForMissingTrip() {

        assertThrows(
                NoSuchElementException.class,
                () -> service.uploadImage("missing", file));

        verifyNoInteractions(storage, validator, mongoTemplate);
    }

    @Test
    void rejectsInvalidImageWithoutChangingExistingImage()
            throws Exception {

        trip.setImageKey("old.jpg");

        when(validator.validate(file))
                .thenThrow(new IllegalArgumentException(
                        "Invalid image"));

        assertThrows(
                IllegalArgumentException.class,
                () -> service.uploadImage("trip123", file));

        verifyNoInteractions(storage, mongoTemplate);
    }

    @Test
    void preservesExistingImageWhenStorageFails()
            throws Exception {

        trip.setImageKey("old.jpg");

        mockValidImage();

        doThrow(new IOException("Storage unavailable"))
                .when(storage)
                .store(anyString(), any(byte[].class));

        assertThrows(
                IOException.class,
                () -> service.uploadImage("trip123", file));

        verifyNoInteractions(mongoTemplate);

        verify(storage, never()).delete(anyString());
    }

    @Test
    void removesNewFileWhenConcurrentUpdatePreventsSave()
            throws Exception {

        trip.setImageKey("old.jpg");

        mockValidImage();

        assertThrows(
                IllegalStateException.class,
                () -> service.uploadImage("trip123", file));

        ArgumentCaptor<String> keyCaptor = ArgumentCaptor.forClass(String.class);

        verify(storage).store(
                keyCaptor.capture(),
                any(byte[].class));

        verify(storage).delete(keyCaptor.getValue());

        verify(storage, never()).delete("old.jpg");
    }

    @Test
    void retrievesJpegImage() throws Exception {

        trip.setImageKey("image.jpg");

        var resource = new ByteArrayResource(content);

        when(storage.load("image.jpg"))
                .thenReturn(resource);

        var result = service.getImage("trip123");

        assertSame(resource, result.resource());
        assertEquals("image/jpeg", result.contentType());
    }

    @Test
    void retrievesPngImage() throws Exception {

        trip.setImageKey("image.png");

        when(storage.load("image.png"))
                .thenReturn(new ByteArrayResource(content));

        var result = service.getImage("trip123");

        assertEquals("image/png", result.contentType());
    }

    @Test
    void rejectsRetrievalWhenTripHasNoImage() {

        assertThrows(
                NoSuchElementException.class,
                () -> service.getImage("trip123"));

        verifyNoInteractions(storage);
    }

    @Test
    void removesExistingImage() throws Exception {

        trip.setImageKey("old.jpg");

        mockSuccessfulUpdate();

        Trip result = service.removeImage("trip123");

        assertNull(result.getImageKey());

        verify(storage).delete("old.jpg");
    }

    @Test
    void removingMissingImageIsIdempotent() {

        Trip result = service.removeImage("trip123");

        assertSame(trip, result);

        verifyNoInteractions(storage, mongoTemplate);
    }

    @Test
    void preservesImageWhenConcurrentRemovalFails()
            throws Exception {

        trip.setImageKey("old.jpg");

        assertThrows(
                IllegalStateException.class,
                () -> service.removeImage("trip123"));

        verify(storage, never()).delete(anyString());
    }

    @Test
    void successfulReplacementSurvivesOldFileCleanupFailure()
            throws Exception {

        trip.setImageKey("old.jpg");

        mockValidImage();
        mockSuccessfulUpdate();

        doThrow(new IOException("Cannot delete old file"))
                .when(storage).delete("old.jpg");

        Trip result = service.uploadImage("trip123", file);

        assertNotNull(result.getImageKey());
        assertNotEquals("old.jpg", result.getImageKey());
    }
}