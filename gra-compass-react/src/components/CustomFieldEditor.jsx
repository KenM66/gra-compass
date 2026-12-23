import { useId, useState } from "react";
import {
  CUSTOM_FIELD_TYPES,
  CUSTOM_FIELD_SCOPES,
  CUSTOM_FIELD_LIMITS,
  CUSTOM_FIELD_TYPE_LABELS,
  CUSTOM_FIELD_SCOPE_LABELS,
  isChoiceField,
  createEmptyOption,
  createCustomFieldDraft,
  validateCustomFieldDraft,
  buildCustomFieldPayload,
} from "../utils/customFieldUtils";

const CustomFieldEditor = ({ field, onSave, onCancel, isSaving = false }) => {
  const inputId = useId();

  const [draft, setDraft] = useState(() => createCustomFieldDraft(field));

  const [validationError, setValidationError] = useState("");

  const isEditing = Boolean(field?.id);

  const updateDraft = (property, value) => {
    setValidationError("");

    setDraft((previous) => ({
      ...previous,
      [property]: value,
    }));
  };

  const handleTypeChange = (type) => {
    setValidationError("");

    setDraft((previous) => ({
      ...previous,
      type,
      options:
        isChoiceField(type) &&
        previous.options.length < CUSTOM_FIELD_LIMITS.MIN_OPTIONS
          ? [createEmptyOption(), createEmptyOption()]
          : previous.options,
    }));
  };

  const handleOptionChange = (localKey, label) => {
    setValidationError("");

    setDraft((previous) => ({
      ...previous,
      options: previous.options.map((option) =>
        option.localKey === localKey ? { ...option, label } : option,
      ),
    }));
  };

  const handleAddOption = () => {
    if (isSaving || draft.options.length >= CUSTOM_FIELD_LIMITS.MAX_OPTIONS) {
      return;
    }

    const newOption = createEmptyOption();

    setValidationError("");

    setDraft((previous) => ({
      ...previous,
      options: [...previous.options, newOption],
    }));
  };

  const handleRemoveOption = (localKey) => {
    if (isSaving || draft.options.length <= CUSTOM_FIELD_LIMITS.MIN_OPTIONS) {
      return;
    }

    setValidationError("");

    setDraft((previous) => ({
      ...previous,
      options: previous.options.filter(
        (option) => option.localKey !== localKey,
      ),
    }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    if (isSaving) {
      return;
    }

    const error = validateCustomFieldDraft(draft);

    if (error) {
      setValidationError(error);
      return;
    }

    setValidationError("");
    onSave(buildCustomFieldPayload(draft));
  };

  return (
    <form className="custom-field-editor" onSubmit={handleSubmit} noValidate>
      <h3>{isEditing ? "Edit Custom Field" : "Add Custom Field"}</h3>

      <fieldset className="custom-field-editor-fields" disabled={isSaving}>
        <div className="custom-field-form-group">
          <label htmlFor={`${inputId}-question`}>Question</label>

          <textarea
            id={`${inputId}-question`}
            value={draft.question}
            maxLength={CUSTOM_FIELD_LIMITS.MAX_QUESTION_LENGTH}
            rows={2}
            required
            onChange={(event) => updateDraft("question", event.target.value)}
          />

          <small>
            {draft.question.length} / {CUSTOM_FIELD_LIMITS.MAX_QUESTION_LENGTH}{" "}
            characters
          </small>
        </div>

        <div className="custom-field-form-row">
          <div className="custom-field-form-group">
            <label htmlFor={`${inputId}-type`}>Field Type</label>

            <select
              id={`${inputId}-type`}
              value={draft.type}
              onChange={(event) => handleTypeChange(event.target.value)}
            >
              {Object.values(CUSTOM_FIELD_TYPES).map((type) => (
                <option key={type} value={type}>
                  {CUSTOM_FIELD_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </div>

          <div className="custom-field-form-group">
            <label htmlFor={`${inputId}-scope`}>Applies To</label>

            <select
              id={`${inputId}-scope`}
              value={draft.scope}
              onChange={(event) => updateDraft("scope", event.target.value)}
            >
              {Object.values(CUSTOM_FIELD_SCOPES).map((scope) => (
                <option key={scope} value={scope}>
                  {CUSTOM_FIELD_SCOPE_LABELS[scope]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="custom-field-required">
          <input
            type="checkbox"
            checked={draft.required}
            onChange={(event) => updateDraft("required", event.target.checked)}
          />
          Required question
        </label>

        {draft.type === CUSTOM_FIELD_TYPES.TEXT && (
          <div className="custom-field-form-group">
            <label htmlFor={`${inputId}-max-length`}>Maximum Text Length</label>

            <input
              id={`${inputId}-max-length`}
              type="number"
              min={1}
              max={CUSTOM_FIELD_LIMITS.MAX_TEXT_LENGTH}
              step={1}
              value={draft.maxLength}
              onChange={(event) => updateDraft("maxLength", event.target.value)}
            />

            <small>Maximum number of characters allowed in an answer.</small>
          </div>
        )}

        {isChoiceField(draft.type) && (
          <div className="custom-field-options">
            <h4>Answer Options</h4>

            {draft.options.map((option, index) => (
              <div className="custom-field-option-row" key={option.localKey}>
                <div className="custom-field-form-group">
                  <label htmlFor={`${inputId}-${option.localKey}`}>
                    Option {index + 1}
                  </label>

                  <input
                    id={`${inputId}-${option.localKey}`}
                    type="text"
                    value={option.label}
                    maxLength={CUSTOM_FIELD_LIMITS.MAX_OPTION_LENGTH}
                    onChange={(event) =>
                      handleOptionChange(option.localKey, event.target.value)
                    }
                  />
                </div>

                <button
                  type="button"
                  className="delete-button"
                  aria-label={`Remove option ${index + 1}`}
                  disabled={
                    draft.options.length <= CUSTOM_FIELD_LIMITS.MIN_OPTIONS
                  }
                  onClick={() => handleRemoveOption(option.localKey)}
                >
                  Remove
                </button>
              </div>
            ))}

            <button
              type="button"
              className="custom-field-secondary-button"
              disabled={draft.options.length >= CUSTOM_FIELD_LIMITS.MAX_OPTIONS}
              onClick={handleAddOption}
            >
              + Add Option
            </button>

            <small>
              {draft.options.length} / {CUSTOM_FIELD_LIMITS.MAX_OPTIONS} options
              {" — "}Minimum of 2 required.
            </small>
          </div>
        )}
      </fieldset>

      {validationError && (
        <p className="custom-field-error" role="alert">
          {validationError}
        </p>
      )}

      <div className="custom-field-editor-actions">
        <button
          type="button"
          className="custom-field-secondary-button"
          disabled={isSaving}
          onClick={onCancel}
        >
          Cancel
        </button>

        <button type="submit" disabled={isSaving}>
          {isSaving ? "Saving..." : "Save Custom Field"}
        </button>
      </div>
    </form>
  );
};

export default CustomFieldEditor;
