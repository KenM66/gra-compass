package com.gragroup.compass.storage;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;

@Component
public class LocalTripImageStorage implements TripImageStorage {

    private final Path storageDirectory;

    public LocalTripImageStorage(
            @Value("${compass.storage.trip-images-directory}") String storageDirectory) {

        this.storageDirectory = Path.of(storageDirectory)
                .toAbsolutePath()
                .normalize();
    }

    @Override
    public void store(String imageKey, byte[] content)
            throws IOException {

        Path destination = resolvePath(imageKey);

        Files.createDirectories(storageDirectory);

        Files.write(
                destination,
                content,
                StandardOpenOption.CREATE_NEW,
                StandardOpenOption.WRITE);
    }

    @Override
    public Resource load(String imageKey) throws IOException {

        Path path = resolvePath(imageKey);

        if (!Files.isRegularFile(path)) {
            throw new java.nio.file.NoSuchFileException(imageKey);
        }

        return new FileSystemResource(path);
    }

    @Override
    public void delete(String imageKey) throws IOException {
        Files.deleteIfExists(resolvePath(imageKey));
    }

    private Path resolvePath(String imageKey) {

        if (imageKey == null ||
                !imageKey.matches("[a-zA-Z0-9_-]+\\.(jpg|png)")) {
            throw new IllegalArgumentException("Invalid image key");
        }

        Path path = storageDirectory.resolve(imageKey).normalize();

        if (!path.startsWith(storageDirectory)) {
            throw new IllegalArgumentException("Invalid image path");
        }

        return path;
    }
}