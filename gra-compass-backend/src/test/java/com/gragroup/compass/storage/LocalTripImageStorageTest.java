package com.gragroup.compass.storage;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.FileAlreadyExistsException;
import java.nio.file.Files;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.*;

class LocalTripImageStorageTest {

    @TempDir
    Path tempDirectory;

    private LocalTripImageStorage storage;

    private final byte[] content = { 1, 2, 3, 4, 5 };

    @BeforeEach
    void setUp() {
        storage = new LocalTripImageStorage(
                tempDirectory.toString());
    }

    @Test
    void storesImage() throws Exception {
        storage.store("image123.jpg", content);

        Path savedFile = tempDirectory.resolve("image123.jpg");

        assertTrue(Files.exists(savedFile));
        assertArrayEquals(content, Files.readAllBytes(savedFile));
    }

    @Test
    void loadsStoredImage() throws Exception {
        storage.store("image123.png", content);

        try (var input = storage.load("image123.png")
                .getInputStream()) {

            assertArrayEquals(content, input.readAllBytes());
        }
    }

    @Test
    void deletesStoredImage() throws Exception {
        storage.store("image123.jpg", content);

        storage.delete("image123.jpg");

        assertFalse(Files.exists(
                tempDirectory.resolve("image123.jpg")));
    }

    @Test
    void deletingMissingImageDoesNotThrow() {
        assertDoesNotThrow(
                () -> storage.delete("missing.jpg"));
    }

    @Test
    void loadingMissingImageThrowsException() {
        assertThrows(
                NoSuchFileException.class,
                () -> storage.load("missing.jpg"));
    }

    @Test
    void rejectsDirectoryTraversal() {
        assertThrows(
                IllegalArgumentException.class,
                () -> storage.store("../outside.jpg", content));
    }

    @Test
    void rejectsUnsupportedExtension() {
        assertThrows(
                IllegalArgumentException.class,
                () -> storage.store("image123.exe", content));
    }

    @Test
    void preventsOverwritingExistingImage() throws Exception {
        storage.store("image123.jpg", content);

        assertThrows(
                FileAlreadyExistsException.class,
                () -> storage.store(
                        "image123.jpg",
                        new byte[] { 9, 9, 9 }));

        assertArrayEquals(
                content,
                Files.readAllBytes(
                        tempDirectory.resolve("image123.jpg")));
    }

    @Test
    void createsStorageDirectoryWhenNeeded() throws Exception {
        Path nestedDirectory = tempDirectory.resolve("nested/images");

        LocalTripImageStorage nestedStorage = new LocalTripImageStorage(
                nestedDirectory.toString());

        nestedStorage.store("image123.png", content);

        assertTrue(Files.exists(
                nestedDirectory.resolve("image123.png")));
    }
}