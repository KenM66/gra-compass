package com.gragroup.compass.service;

import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Locale;

@Component
public class TripImageValidator {

    private static final long MAX_FILE_SIZE = 5 * 1024 * 1024;
    private static final int MAX_DIMENSION = 6000;
    private static final long MAX_PIXELS = 20_000_000;

    public ValidatedImage validate(MultipartFile file)
            throws IOException {

        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException(
                    "An image file is required.");
        }

        if (file.getSize() > MAX_FILE_SIZE) {
            throw new IllegalArgumentException(
                    "Image cannot exceed 5 MB.");
        }

        byte[] content = file.getBytes();

        try (var input = ImageIO.createImageInputStream(
                new ByteArrayInputStream(content))) {

            if (input == null) {
                throw new IllegalArgumentException(
                        "Invalid image file.");
            }

            var readers = ImageIO.getImageReaders(input);

            if (!readers.hasNext()) {
                throw new IllegalArgumentException(
                        "Invalid or unsupported image file.");
            }

            ImageReader reader = readers.next();

            try {
                reader.setInput(input);

                String format = reader.getFormatName()
                        .toLowerCase(Locale.ROOT);

                String extension = switch (format) {
                    case "jpeg", "jpg" -> "jpg";
                    case "png" -> "png";
                    default -> throw new IllegalArgumentException(
                            "Only JPEG and PNG images are supported.");
                };

                int width = reader.getWidth(0);
                int height = reader.getHeight(0);

                if (width <= 0 || height <= 0 ||
                        width > MAX_DIMENSION ||
                        height > MAX_DIMENSION ||
                        (long) width * height > MAX_PIXELS) {

                    throw new IllegalArgumentException(
                            "Image dimensions are too large.");
                }

                if (reader.read(0) == null) {
                    throw new IllegalArgumentException(
                            "Invalid image file.");
                }

                return new ValidatedImage(content, extension);

            } finally {
                reader.dispose();
            }

        } catch (IOException exception) {
            throw new IllegalArgumentException(
                    "Invalid or corrupted image file.", exception);
        }
    }

    public record ValidatedImage(
            byte[] content,
            String extension) {
    }
}