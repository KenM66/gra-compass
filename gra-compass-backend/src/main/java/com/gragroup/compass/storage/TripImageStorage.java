package com.gragroup.compass.storage;

import org.springframework.core.io.Resource;

import java.io.IOException;

public interface TripImageStorage {

    void store(String imageKey, byte[] content) throws IOException;

    Resource load(String imageKey) throws IOException;

    void delete(String imageKey) throws IOException;
}