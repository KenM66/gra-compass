import {
  CUSTOM_FIELD_TYPES,
  CUSTOM_FIELD_SCOPES,
  isChoiceField,
} from "./customFieldUtils";

export const getApplicableCustomFields = (fields, isGuest = false) =>
  (fields ?? []).filter(
    (field) =>
      !isGuest ||
      (field.scope ?? CUSTOM_FIELD_SCOPES.BOTH) === CUSTOM_FIELD_SCOPES.BOTH,
  );

export const createCustomAnswerDraft = (fields, savedAnswers) => {
  const answersByField = new Map(
    (savedAnswers ?? []).map((answer) => [
      answer.customFieldId,
      answer.answers ?? [],
    ]),
  );

  return Object.fromEntries(
    (fields ?? []).map((field) => [
      field.id,
      [...(answersByField.get(field.id) ?? [])],
    ]),
  );
};

export const getCustomAnswerDisplay = (field, answers) => {
  const values = answers ?? [];

  if (values.length === 0) {
    return "Not Provided";
  }

  if (field.type === CUSTOM_FIELD_TYPES.TEXT) {
    return values[0]?.trim() ? values[0] : "Not Provided";
  }

  if (isChoiceField(field.type)) {
    const labels = new Map(
      (field.options ?? []).map((option) => [option.id, option.label]),
    );

    return values
      .map((value) => labels.get(value) ?? "Unknown Option")
      .join(", ");
  }

  return "Unsupported Field Type";
};

export const validateCustomAnswerDraft = (fields, draft) => {
  for (const field of fields ?? []) {
    const answers = draft[field.id] ?? [];

    if (!Array.isArray(answers)) {
      return `Invalid answer for "${field.question}".`;
    }

    if (answers.length === 0) {
      continue;
    }

    if (field.type === CUSTOM_FIELD_TYPES.TEXT) {
      if (answers.length !== 1 || typeof answers[0] !== "string") {
        return `Enter a valid text answer for "${field.question}".`;
      }

      if (answers[0].trim() && answers[0].length > field.maxLength) {
        return `"${field.question}" cannot exceed ${field.maxLength} characters.`;
      }

      continue;
    }

    if (isChoiceField(field.type)) {
      if (field.type === CUSTOM_FIELD_TYPES.RADIO && answers.length > 1) {
        return `Select only one answer for "${field.question}".`;
      }

      if (new Set(answers).size !== answers.length) {
        return `Duplicate answers for "${field.question}".`;
      }

      const validOptionIds = new Set(
        (field.options ?? []).map((option) => option.id),
      );

      if (answers.some((answer) => !validOptionIds.has(answer))) {
        return `An answer for "${field.question}" is no longer available.`;
      }

      continue;
    }

    return `Unsupported field type for "${field.question}".`;
  }

  return null;
};

export const buildCustomAnswerPayload = (fields, draft) =>
  (fields ?? [])
    .map((field) => {
      let answers = [...(draft[field.id] ?? [])];

      if (field.type === CUSTOM_FIELD_TYPES.TEXT) {
        answers = answers[0]?.trim() ? answers : [];
      }

      return {
        customFieldId: field.id,
        answers,
      };
    })
    .filter((answer) => answer.answers.length > 0);
