package com.gragroup.compass.model.customfield;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.springframework.data.annotation.TypeAlias;

@Getter
@Setter
@NoArgsConstructor
@TypeAlias("customTextField")

public class TextField extends CustomField {

    private int maxLength = 255;
}