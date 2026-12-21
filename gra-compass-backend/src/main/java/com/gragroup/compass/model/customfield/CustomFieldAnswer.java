package com.gragroup.compass.model.customfield;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
public class CustomFieldAnswer {

    private String customFieldId;
    private List<String> answers = new ArrayList<>();
}