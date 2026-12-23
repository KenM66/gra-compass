export const CUSTOM_FIELD_TYPES = {
  TEXT: "TEXT",
  RADIO: "RADIO",
  CHECKBOX: "CHECKBOX",
};

export const CUSTOM_FIELD_SCOPES = {
  REGISTRATION_ONLY: "REGISTRATION_ONLY",
  BOTH: "BOTH",
};

export const CUSTOM_FIELD_LIMITS = {
  MAX_QUESTION_LENGTH: 500,
  MAX_OPTION_LENGTH: 255,
  MAX_TEXT_LENGTH: 5000,
  DEFAULT_TEXT_LENGTH: 255,
  MIN_OPTIONS: 2,
  MAX_OPTIONS: 100,
};

export const CUSTOM_FIELD_TYPE_LABELS = {
  TEXT: "Text",
  RADIO: "Radio Buttons",
  CHECKBOX: "Checkboxes",
};

export const CUSTOM_FIELD_SCOPE_LABELS = {
  REGISTRATION_ONLY: "Primary Traveler Only",
  BOTH: "Primary Traveler and Guest",
};

export const isChoiceField = (type) =>
  type === CUSTOM_FIELD_TYPES.RADIO || type === CUSTOM_FIELD_TYPES.CHECKBOX;

export const createEmptyOption = () => ({
  id: "",
  label: "",
  localKey: crypto.randomUUID(),
});

export const createEmptyCustomField = () => ({
  id: "",
  type: CUSTOM_FIELD_TYPES.TEXT,
  question: "",
  required: false,
  scope: CUSTOM_FIELD_SCOPES.BOTH,
  maxLength: CUSTOM_FIELD_LIMITS.DEFAULT_TEXT_LENGTH,
  options: [createEmptyOption(), createEmptyOption()],
});

export const createCustomFieldDraft = (field) => {
  if (!field) {
    return createEmptyCustomField();
  }

  return {
    id: field.id ?? "",
    type: field.type,
    question: field.question ?? "",
    required: field.required ?? false,
    scope: field.scope ?? CUSTOM_FIELD_SCOPES.BOTH,
    maxLength: field.maxLength ?? CUSTOM_FIELD_LIMITS.DEFAULT_TEXT_LENGTH,
    options: isChoiceField(field.type)
      ? (field.options ?? []).map((option) => ({
          id: option.id ?? "",
          label: option.label ?? "",
          localKey: crypto.randomUUID(),
        }))
      : [createEmptyOption(), createEmptyOption()],
  };
};

export const validateCustomFieldDraft = (field) => {
  if (!Object.values(CUSTOM_FIELD_TYPES).includes(field.type)) {
    return "Select a valid custom field type.";
  }

  const question = field.question.trim();

  if (!question) {
    return "Question is required.";
  }

  if (question.length > CUSTOM_FIELD_LIMITS.MAX_QUESTION_LENGTH) {
    return "Question cannot exceed 500 characters.";
  }

  if (!Object.values(CUSTOM_FIELD_SCOPES).includes(field.scope)) {
    return "Select who this question applies to.";
  }

  if (field.type === CUSTOM_FIELD_TYPES.TEXT) {
    const maxLength = Number(field.maxLength);

    if (
      !Number.isInteger(maxLength) ||
      maxLength < 1 ||
      maxLength > CUSTOM_FIELD_LIMITS.MAX_TEXT_LENGTH
    ) {
      return "Maximum text length must be between 1 and 5000.";
    }
  }

  if (isChoiceField(field.type)) {
    const options = field.options ?? [];

    if (
      options.length < CUSTOM_FIELD_LIMITS.MIN_OPTIONS ||
      options.length > CUSTOM_FIELD_LIMITS.MAX_OPTIONS
    ) {
      return "Provide between 2 and 100 options.";
    }

    const normalizedLabels = new Set();

    for (const option of options) {
      const label = option.label.trim();

      if (!label) {
        return "All options must have a label.";
      }

      if (label.length > CUSTOM_FIELD_LIMITS.MAX_OPTION_LENGTH) {
        return "Option labels cannot exceed 255 characters.";
      }

      const normalizedLabel = label.toLowerCase();

      if (normalizedLabels.has(normalizedLabel)) {
        return "Duplicate option labels are not allowed.";
      }

      normalizedLabels.add(normalizedLabel);
    }
  }

  return null;
};

export const buildCustomFieldPayload = (field) => {
  const payload = {
    type: field.type,
    question: field.question.trim(),
    required: field.required,
    scope: field.scope,
  };

  if (field.id) {
    payload.id = field.id;
  }

  if (field.type === CUSTOM_FIELD_TYPES.TEXT) {
    payload.maxLength = Number(field.maxLength);
  }

  if (isChoiceField(field.type)) {
    payload.options = field.options.map((option) => ({
      ...(option.id ? { id: option.id } : {}),
      label: option.label.trim(),
    }));
  }

  return payload;
};
