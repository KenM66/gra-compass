package com.gragroup.compass.service;

import com.gragroup.compass.dto.CreateTripRequest;
import com.gragroup.compass.dto.UpdateTripRequest;
import com.gragroup.compass.model.Trip;
import com.gragroup.compass.repository.TripRepository;
import com.gragroup.compass.storage.TripImageStorage;

import org.bson.Document;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;

import java.io.IOException;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class TripServiceTest {

    private TripRepository tripRepository;
    private MongoTemplate mongoTemplate;
    private TripImageStorage tripImageStorage;
    private TripService tripService;

    @BeforeEach
    void setUp() {
        tripRepository = mock(TripRepository.class);
        mongoTemplate = mock(MongoTemplate.class);
        tripImageStorage = mock(TripImageStorage.class);

        tripService = new TripService(
                tripRepository,
                mongoTemplate,
                tripImageStorage);
    }

    private Trip createExistingTrip() {
        Trip trip = new Trip();
        trip.setId("trip123");
        trip.setName("Alaska Adventure");
        return trip;
    }

    private void mockAtomicUpdate(Trip result) {
        when(mongoTemplate.findAndModify(
                any(Query.class),
                any(Update.class),
                any(FindAndModifyOptions.class),
                eq(Trip.class)))
                .thenReturn(result);
    }

    private Document captureUpdatedFields() {

        ArgumentCaptor<Query> queryCaptor = ArgumentCaptor.forClass(Query.class);

        ArgumentCaptor<Update> updateCaptor = ArgumentCaptor.forClass(Update.class);

        ArgumentCaptor<FindAndModifyOptions> optionsCaptor = ArgumentCaptor.forClass(FindAndModifyOptions.class);

        verify(mongoTemplate).findAndModify(
                queryCaptor.capture(),
                updateCaptor.capture(),
                optionsCaptor.capture(),
                eq(Trip.class));

        assertEquals(
                "trip123",
                queryCaptor.getValue().getQueryObject().get("id"));

        assertTrue(optionsCaptor.getValue().isReturnNew());
        assertFalse(optionsCaptor.getValue().isUpsert());

        verify(tripRepository, never()).save(any(Trip.class));

        return updateCaptor.getValue()
                .getUpdateObject()
                .get("$set", Document.class);
    }

    @Test
    void getsAllTrips() {
        Trip trip = createExistingTrip();

        when(tripRepository.findAll())
                .thenReturn(List.of(trip));

        List<Trip> result = tripService.getAllTrips();

        assertEquals(1, result.size());
        assertEquals("Alaska Adventure",
                result.getFirst().getName());

        verify(tripRepository).findAll();
    }

    @Test
    void getsTripById() {
        Trip trip = createExistingTrip();

        when(tripRepository.findById("trip123"))
                .thenReturn(Optional.of(trip));

        Optional<Trip> result = tripService.getTripById("trip123");

        assertTrue(result.isPresent());
        assertEquals("Alaska Adventure",
                result.get().getName());
    }

    @Test
    void createsTripWithBackendOwnedDefaults() {
        CreateTripRequest request = new CreateTripRequest();

        request.setName("Cancun Incentive Trip");
        request.setDestination("Cancun, Mexico");
        request.setRegistrationCapacity(250);
        request.setTravelerCapacity(300);

        when(tripRepository.save(any(Trip.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        Trip result = tripService.createTrip(request);

        assertNull(result.getId());
        assertNull(result.getImageKey());
        assertEquals("Cancun Incentive Trip", result.getName());
        assertEquals("Cancun, Mexico", result.getDestination());
        assertEquals(250, result.getRegistrationCapacity());
        assertEquals(300, result.getTravelerCapacity());
        assertFalse(result.isRegistrationsPaused());

        verify(tripRepository).save(any(Trip.class));
    }

    @Test
    void updatesOnlyEditableTripFields() {
        Trip existingTrip = createExistingTrip();

        UpdateTripRequest request = new UpdateTripRequest();

        request.setName("Updated Trip");
        request.setDestination("Orlando, Florida");
        request.setStartDate(LocalDate.of(2027, 6, 21));
        request.setEndDate(LocalDate.of(2027, 6, 28));
        request.setRegistrationCapacity(250);
        request.setTravelerCapacity(300);
        request.setRegistrationCloseDate(
                LocalDate.of(2027, 5, 21));

        Trip updatedTrip = createExistingTrip();
        updatedTrip.setName("Updated Trip");
        updatedTrip.setImageKey("new-image.jpg");
        updatedTrip.setRegistrationsPaused(true);

        mockAtomicUpdate(updatedTrip);

        Trip result = tripService.updateTrip(existingTrip, request);

        Document fields = captureUpdatedFields();

        assertEquals(7, fields.size());
        assertEquals("Updated Trip", fields.get("name"));
        assertEquals("Orlando, Florida",
                fields.get("destination"));
        assertEquals(request.getStartDate(),
                fields.get("startDate"));
        assertEquals(request.getEndDate(),
                fields.get("endDate"));
        assertEquals(250, fields.get("registrationCapacity"));
        assertEquals(300, fields.get("travelerCapacity"));
        assertEquals(request.getRegistrationCloseDate(),
                fields.get("registrationCloseDate"));

        assertFalse(fields.containsKey("imageKey"));
        assertFalse(fields.containsKey("registrationsPaused"));
        assertFalse(fields.containsKey("id"));

        assertEquals("new-image.jpg", result.getImageKey());
        assertTrue(result.isRegistrationsPaused());
    }

    @Test
    void preservesNewImageWhenUpdatingStaleTrip() {
        Trip staleTrip = createExistingTrip();
        staleTrip.setImageKey("old-image.jpg");

        Trip currentTrip = createExistingTrip();
        currentTrip.setImageKey("new-image.jpg");

        UpdateTripRequest request = new UpdateTripRequest();
        request.setName("Updated Alaska Adventure");

        mockAtomicUpdate(currentTrip);

        Trip result = tripService.updateTrip(staleTrip, request);

        Document fields = captureUpdatedFields();

        assertFalse(fields.containsKey("imageKey"));
        assertEquals("new-image.jpg", result.getImageKey());
    }

    @Test
    void pausesRegistrationsWithoutChangingOtherFields() {
        Trip existingTrip = createExistingTrip();

        Trip updatedTrip = createExistingTrip();
        updatedTrip.setRegistrationsPaused(true);
        updatedTrip.setImageKey("alaska.jpg");

        mockAtomicUpdate(updatedTrip);

        Trip result = tripService.pauseRegistrations(existingTrip);

        Document fields = captureUpdatedFields();

        assertEquals(
                new Document("registrationsPaused", true),
                fields);

        assertTrue(result.isRegistrationsPaused());
        assertEquals("alaska.jpg", result.getImageKey());
    }

    @Test
    void resumesRegistrationsWithoutChangingOtherFields() {
        Trip existingTrip = createExistingTrip();
        existingTrip.setRegistrationsPaused(true);

        Trip updatedTrip = createExistingTrip();
        updatedTrip.setRegistrationsPaused(false);
        updatedTrip.setImageKey("alaska.jpg");

        mockAtomicUpdate(updatedTrip);

        Trip result = tripService.resumeRegistrations(existingTrip);

        Document fields = captureUpdatedFields();

        assertEquals(
                new Document("registrationsPaused", false),
                fields);

        assertFalse(result.isRegistrationsPaused());
        assertEquals("alaska.jpg", result.getImageKey());
    }

    @Test
    void returnsNullWhenTripDisappearsBeforeUpdate() {
        mockAtomicUpdate(null);

        Trip result = tripService.updateTrip(
                createExistingTrip(),
                new UpdateTripRequest());

        assertNull(result);

        captureUpdatedFields();
    }

    @Test
    void deletesTripWithoutImage() {
        Trip trip = createExistingTrip();

        when(mongoTemplate.findAndRemove(
                any(Query.class), eq(Trip.class)))
                .thenReturn(trip);

        assertTrue(tripService.deleteTrip("trip123"));

        verifyNoInteractions(tripImageStorage);
        verify(tripRepository, never()).deleteById(anyString());
    }

    @Test
    void deletesAssociatedImageAfterRemovingTrip()
            throws IOException {

        Trip trip = createExistingTrip();
        trip.setImageKey("alaska.jpg");

        when(mongoTemplate.findAndRemove(
                any(Query.class), eq(Trip.class)))
                .thenReturn(trip);

        assertTrue(tripService.deleteTrip("trip123"));

        var order = inOrder(mongoTemplate, tripImageStorage);

        order.verify(mongoTemplate).findAndRemove(
                any(Query.class), eq(Trip.class));

        order.verify(tripImageStorage).delete("alaska.jpg");
    }

    @Test
    void returnsFalseWhenDeletingMissingTrip() {

        when(mongoTemplate.findAndRemove(
                any(Query.class), eq(Trip.class)))
                .thenReturn(null);

        assertFalse(tripService.deleteTrip("trip123"));

        verifyNoInteractions(tripImageStorage);
    }

    @Test
    void retainsSuccessfulDeletionWhenImageCleanupFails()
            throws IOException {

        Trip trip = createExistingTrip();
        trip.setImageKey("alaska.jpg");

        when(mongoTemplate.findAndRemove(
                any(Query.class), eq(Trip.class)))
                .thenReturn(trip);

        doThrow(new IOException("Storage unavailable"))
                .when(tripImageStorage)
                .delete("alaska.jpg");

        assertTrue(tripService.deleteTrip("trip123"));

        verify(tripImageStorage).delete("alaska.jpg");
    }

    @Test
    void doesNotDeleteImageWhenDatabaseRemovalFails() {

        when(mongoTemplate.findAndRemove(
                any(Query.class), eq(Trip.class)))
                .thenThrow(new IllegalStateException(
                        "Database unavailable"));

        assertThrows(
                IllegalStateException.class,
                () -> tripService.deleteTrip("trip123"));

        verifyNoInteractions(tripImageStorage);
    }
}