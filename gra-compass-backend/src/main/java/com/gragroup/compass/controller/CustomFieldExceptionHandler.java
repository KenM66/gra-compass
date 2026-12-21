package com.gragroup.compass.controller;

import com.mongodb.MongoException;

import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.TransactionException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.Map;

@RestControllerAdvice(assignableTypes = {
        CustomFieldController.class,
        CustomFieldAnswerController.class
})
public class CustomFieldExceptionHandler {

    @ExceptionHandler({
            DataAccessException.class,
            TransactionException.class
    })
    public ResponseEntity<Map<String, String>> handleDatabaseException(
            RuntimeException exception) {

        Throwable cause = exception;

        while (cause != null) {

            if (cause instanceof MongoException mongoException
                    && mongoException.getCode() == 112) {

                return ResponseEntity.status(HttpStatus.CONFLICT)
                        .body(Map.of(
                                "message",
                                "Custom fields changed concurrently. "
                                        + "Please retry."));
            }

            cause = cause.getCause();
        }

        throw exception;
    }
}