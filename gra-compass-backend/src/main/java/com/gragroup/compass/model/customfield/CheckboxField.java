package com.gragroup.compass.model.customfield;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.springframework.data.annotation.TypeAlias;

import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@TypeAlias("customCheckboxField")

public class CheckboxField extends CustomField {

    private List<FieldOption> options = new ArrayList<>();
}