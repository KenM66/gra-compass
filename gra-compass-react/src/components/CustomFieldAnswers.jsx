import { useId, useRef, useState } from "react";
import { CUSTOM_FIELD_TYPES } from "../utils/customFieldUtils";
import "../styles/CustomFieldAnswers.css";
import {
  getApplicableCustomFields,
  createCustomAnswerDraft,
  getCustomAnswerDisplay,
  validateCustomAnswerDraft,
  buildCustomAnswerPayload,
} from "../utils/customFieldAnswerUtils";

const CustomFieldAnswers = ({
  customFields = [],
  savedAnswers = [],
  isGuest = false,
  disabled = false,
  onSave,
}) => {
  const inputId = useId();

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [draft, setDraft] = useState({});
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const requestPending = useRef(false);

  const fields = getApplicableCustomFields(customFields, isGuest);

  const savedDraft = createCustomAnswerDraft(fields, savedAnswers);

  const handleEdit = () => {
    if (disabled || requestPending.current) {
      return;
    }

    setDraft(createCustomAnswerDraft(fields, savedAnswers));
    setError("");
    setSuccess("");
    setIsEditing(true);
  };

  const handleCancel = () => {
    if (requestPending.current) {
      return;
    }

    setDraft({});
    setError("");
    setSuccess("");
    setIsEditing(false);
  };

  const updateAnswer = (fieldId, answers) => {
    setError("");

    setDraft((previous) => ({
      ...previous,
      [fieldId]: answers,
    }));
  };

  const toggleCheckbox = (fieldId, optionId) => {
    setError("");

    setDraft((previous) => {
      const currentAnswers = previous[fieldId] ?? [];

      return {
        ...previous,
        [fieldId]: currentAnswers.includes(optionId)
          ? currentAnswers.filter((answer) => answer !== optionId)
          : [...currentAnswers, optionId],
      };
    });
  };

  const handleSave = async () => {
    if (disabled || requestPending.current) {
      return;
    }

    setError("");
    setSuccess("");

    const validationError = validateCustomAnswerDraft(fields, draft);

    if (validationError) {
      setError(validationError);
      return;
    }

    requestPending.current = true;
    setIsSaving(true);

    try {
      await onSave(buildCustomAnswerPayload(fields, draft));

      setIsEditing(false);
      setDraft({});
      setSuccess("Custom field answers saved successfully.");
    } catch (err) {
      setError(
        typeof err === "string"
          ? err
          : err?.message || "Failed to save custom field answers.",
      );
    } finally {
      requestPending.current = false;
      setIsSaving(false);
    }
  };

  if (fields.length === 0) {
    return null;
  }

  return (
    <section
      className="details-section custom-field-answers"
      aria-label="Custom Registration Fields"
      aria-busy={isSaving}
    >
      <div className="details-section-header">
        <h2>Custom Registration Fields</h2>

        {!isEditing && (
          <button
            type="button"
            disabled={disabled || isSaving}
            onClick={handleEdit}
          >
            Edit
          </button>
        )}
      </div>

      {fields.map((field) => {
        const answers = isEditing
          ? (draft[field.id] ?? [])
          : (savedDraft[field.id] ?? []);

        const questionId = `${inputId}-${field.id}`;

        return (
          <div className="custom-answer-row" key={field.id}>
            <div className="custom-answer-question" id={`${questionId}-label`}>
              <strong>{field.question}</strong>

              {field.required && (
                <span className="custom-answer-required">Required</span>
              )}
            </div>

            {!isEditing ? (
              <div className="custom-answer-display">
                {getCustomAnswerDisplay(field, answers)}
              </div>
            ) : (
              <fieldset
                className="custom-answer-controls"
                disabled={disabled || isSaving}
                aria-labelledby={`${questionId}-label`}
              >
                {field.type === CUSTOM_FIELD_TYPES.TEXT && (
                  <>
                    <textarea
                      aria-labelledby={`${questionId}-label`}
                      value={answers[0] ?? ""}
                      maxLength={field.maxLength}
                      rows={3}
                      onChange={(event) =>
                        updateAnswer(field.id, [event.target.value])
                      }
                    />

                    <small>
                      {(answers[0] ?? "").length} / {field.maxLength} characters
                    </small>
                  </>
                )}

                {field.type === CUSTOM_FIELD_TYPES.RADIO && (
                  <>
                    {(field.options ?? []).map((option) => (
                      <label className="custom-answer-option" key={option.id}>
                        <input
                          type="radio"
                          name={questionId}
                          value={option.id}
                          checked={answers.includes(option.id)}
                          onChange={() => updateAnswer(field.id, [option.id])}
                        />

                        <span>{option.label}</span>
                      </label>
                    ))}

                    <button
                      type="button"
                      className="custom-answer-clear-button"
                      disabled={answers.length === 0}
                      onClick={() => updateAnswer(field.id, [])}
                    >
                      Clear Selection
                    </button>
                  </>
                )}

                {field.type === CUSTOM_FIELD_TYPES.CHECKBOX &&
                  (field.options ?? []).map((option) => (
                    <label className="custom-answer-option" key={option.id}>
                      <input
                        type="checkbox"
                        value={option.id}
                        checked={answers.includes(option.id)}
                        onChange={() => toggleCheckbox(field.id, option.id)}
                      />

                      <span>{option.label}</span>
                    </label>
                  ))}
              </fieldset>
            )}
          </div>
        );
      })}

      {isEditing && (
        <div className="edit-actions">
          <button
            type="button"
            disabled={disabled || isSaving}
            onClick={handleSave}
          >
            {isSaving ? "Saving..." : "Save"}
          </button>

          <button type="button" disabled={isSaving} onClick={handleCancel}>
            Cancel
          </button>
        </div>
      )}

      {error && (
        <p className="custom-field-error" role="alert">
          {error}
        </p>
      )}

      {success && (
        <p className="custom-field-success" role="status">
          {success}
        </p>
      )}
    </section>
  );
};

export default CustomFieldAnswers;
