package com.gragroup.compass.service;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;

import static org.junit.jupiter.api.Assertions.*;

class TripImageValidatorTest {

    private final TripImageValidator validator = new TripImageValidator();

    private byte[] createImage(
            String format,
            int width,
            int height) throws IOException {

        BufferedImage image = new BufferedImage(
                width,
                height,
                BufferedImage.TYPE_INT_RGB);

        ByteArrayOutputStream output = new ByteArrayOutputStream();

        assertTrue(ImageIO.write(image, format, output));

        return output.toByteArray();
    }

    @Test
    void acceptsValidJpegImage() throws Exception {

        byte[] content = createImage("jpg", 100, 100);

        MockMultipartFile file = new MockMultipartFile(
                "image",
                "vacation.jpg",
                "image/jpeg",
                content);

        var result = validator.validate(file);

        assertEquals("jpg", result.extension());
        assertArrayEquals(content, result.content());
    }

    @Test
    void acceptsValidPngImage() throws Exception {

        byte[] content = createImage("png", 100, 100);

        MockMultipartFile file = new MockMultipartFile(
                "image",
                "vacation.png",
                "image/png",
                content);

        var result = validator.validate(file);

        assertEquals("png", result.extension());
        assertArrayEquals(content, result.content());
    }

    @Test
    void detectsActualFormatInsteadOfTrustingFilename()
            throws Exception {

        byte[] content = createImage("png", 100, 100);

        MockMultipartFile file = new MockMultipartFile(
                "image",
                "vacation.jpg",
                "image/jpeg",
                content);

        var result = validator.validate(file);

        assertEquals("png", result.extension());
    }

    @Test
    void rejectsNullFile() {
        assertThrows(
                IllegalArgumentException.class,
                () -> validator.validate(null));
    }

    @Test
    void rejectsEmptyFile() {

        MockMultipartFile file = new MockMultipartFile(
                "image",
                "empty.jpg",
                "image/jpeg",
                new byte[0]);

        assertThrows(
                IllegalArgumentException.class,
                () -> validator.validate(file));
    }

    @Test
    void rejectsOversizedFile() {

        MockMultipartFile file = new MockMultipartFile(
                "image",
                "large.jpg",
                "image/jpeg",
                new byte[5 * 1024 * 1024 + 1]);

        assertThrows(
                IllegalArgumentException.class,
                () -> validator.validate(file));
    }

    @Test
    void rejectsFakeImage() {

        MockMultipartFile file = new MockMultipartFile(
                "image",
                "fake.jpg",
                "image/jpeg",
                "This is not an image".getBytes());

        assertThrows(
                IllegalArgumentException.class,
                () -> validator.validate(file));
    }

    @Test
    void rejectsUnsupportedImageFormat() throws Exception {

        byte[] content = createImage("gif", 100, 100);

        MockMultipartFile file = new MockMultipartFile(
                "image",
                "vacation.gif",
                "image/gif",
                content);

        assertThrows(
                IllegalArgumentException.class,
                () -> validator.validate(file));
    }

    @Test
    void rejectsExcessiveImageWidth() throws Exception {

        byte[] content = createImage("png", 6001, 10);

        MockMultipartFile file = new MockMultipartFile(
                "image",
                "wide.png",
                "image/png",
                content);

        assertThrows(
                IllegalArgumentException.class,
                () -> validator.validate(file));
    }

    @Test
    void rejectsExcessiveImageHeight() throws Exception {

        byte[] content = createImage("png", 10, 6001);

        MockMultipartFile file = new MockMultipartFile(
                "image",
                "tall.png",
                "image/png",
                content);

        assertThrows(
                IllegalArgumentException.class,
                () -> validator.validate(file));
    }
}