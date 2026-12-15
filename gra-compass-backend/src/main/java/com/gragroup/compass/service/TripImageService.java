package com.gragroup.compass.service;

import com.gragroup.compass.model.Trip;
import com.gragroup.compass.repository.TripRepository;
import com.gragroup.compass.storage.TripImageStorage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.Resource;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.NoSuchElementException;
import java.util.UUID;

@Service
public class TripImageService {

    private static final Logger logger = LoggerFactory.getLogger(TripImageService.class);

    private final TripRepository tripRepository;
    private final TripImageStorage storage;
    private final TripImageValidator validator;
    private final MongoTemplate mongoTemplate;

    public TripImageService(
            TripRepository tripRepository,
            TripImageStorage storage,
            TripImageValidator validator,
            MongoTemplate mongoTemplate) {

        this.tripRepository = tripRepository;
        this.storage = storage;
        this.validator = validator;
        this.mongoTemplate = mongoTemplate;
    }

    public Trip uploadImage(
            String tripId,
            MultipartFile file) throws IOException {

        Trip trip = findTrip(tripId);

        var image = validator.validate(file);

        String newImageKey = UUID.randomUUID() + "." + image.extension();

        String previousImageKey = trip.getImageKey();

        storage.store(newImageKey, image.content());

        Trip updatedTrip;

        try {
            updatedTrip = updateImageKey(
                    tripId,
                    previousImageKey,
                    newImageKey);

        } catch (RuntimeException exception) {
            // Preserve the new file if the database outcome
            // is uncertain, avoiding a broken image reference.
            logger.warn(
                    "Could not confirm image update for trip {}",
                    tripId,
                    exception);

            throw exception;
        }

        if (updatedTrip == null) {
            deleteQuietly(newImageKey);

            throw new IllegalStateException(
                    "Trip image changed concurrently. Please retry.");
        }

        deleteQuietly(previousImageKey);

        return updatedTrip;
    }

    public StoredImage getImage(String tripId)
            throws IOException {

        Trip trip = findTrip(tripId);

        String imageKey = trip.getImageKey();

        if (imageKey == null) {
            throw new NoSuchElementException(
                    "Trip does not have an image.");
        }

        Resource resource = storage.load(imageKey);

        String contentType = imageKey.endsWith(".png")
                ? "image/png"
                : "image/jpeg";

        return new StoredImage(resource, contentType);
    }

    public Trip removeImage(String tripId) {

        Trip trip = findTrip(tripId);

        String previousImageKey = trip.getImageKey();

        if (previousImageKey == null) {
            return trip;
        }

        Trip updatedTrip = updateImageKey(
                tripId,
                previousImageKey,
                null);

        if (updatedTrip == null) {
            throw new IllegalStateException(
                    "Trip image changed concurrently. Please retry.");
        }

        deleteQuietly(previousImageKey);

        return updatedTrip;
    }

    private Trip findTrip(String tripId) {

        return tripRepository.findById(tripId)
                .orElseThrow(() -> new NoSuchElementException(
                        "Trip not found."));
    }

    private Trip updateImageKey(
            String tripId,
            String previousImageKey,
            String newImageKey) {

        Query query = Query.query(
                Criteria.where("id").is(tripId)
                        .and("imageKey").is(previousImageKey));

        Update update = new Update();

        if (newImageKey == null) {
            update.unset("imageKey");
        } else {
            update.set("imageKey", newImageKey);
        }

        return mongoTemplate.findAndModify(
                query,
                update,
                FindAndModifyOptions.options().returnNew(true),
                Trip.class);
    }

    private void deleteQuietly(String imageKey) {

        if (imageKey == null) {
            return;
        }

        try {
            storage.delete(imageKey);

        } catch (IOException | RuntimeException exception) {
            logger.warn(
                    "Unable to delete trip image {}",
                    imageKey,
                    exception);
        }
    }

    public record StoredImage(
            Resource resource,
            String contentType) {
    }
}