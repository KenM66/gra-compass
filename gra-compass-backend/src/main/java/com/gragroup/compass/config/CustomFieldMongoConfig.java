package com.gragroup.compass.config;

import com.gragroup.compass.model.customfield.TextField;
import com.gragroup.compass.model.customfield.RadioField;
import com.gragroup.compass.model.customfield.CheckboxField;

import org.springframework.context.annotation.Configuration;
import org.springframework.data.mongodb.core.mapping.MongoMappingContext;

@Configuration
public class CustomFieldMongoConfig {

    public CustomFieldMongoConfig(
            MongoMappingContext mappingContext) {

        mappingContext.getPersistentEntity(TextField.class);
        mappingContext.getPersistentEntity(RadioField.class);
        mappingContext.getPersistentEntity(CheckboxField.class);
    }
}