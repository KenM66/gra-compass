import { useRef, useState } from "react";
import { useDispatch } from "react-redux";
import {
  createCustomField,
  updateCustomField,
  deleteCustomField,
} from "../store/tripsSlice";
import {
  CUSTOM_FIELD_TYPES,
  CUSTOM_FIELD_TYPE_LABELS,
  CUSTOM_FIELD_SCOPE_LABELS,
  isChoiceField,
} from "../utils/customFieldUtils";
import CustomFieldEditor from "./CustomFieldEditor";
import "../styles/CustomFieldManager.css";

const CustomFieldManager = ({ tripId, customFields = [] }) => {
  const dispatch = useDispatch();

  const [editor, setEditor] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const requestPending = useRef(false);

  const clearFeedback = () => {
    setError("");
    setSuccess("");
  };

  const handleAdd = () => {
    if (requestPending.current) {
      return;
    }

    clearFeedback();

    setEditor({
      mode: "create",
      field: null,
    });
  };

  const handleEdit = (field) => {
    if (requestPending.current) {
      return;
    }

    clearFeedback();

    setEditor({
      mode: "edit",
      field,
    });
  };

  const handleCancel = () => {
    if (requestPending.current) {
      return;
    }

    setEditor(null);
    clearFeedback();
  };

  const handleSave = async (field) => {
    if (!editor || requestPending.current) {
      return;
    }

    requestPending.current = true;
    setIsSaving(true);
    clearFeedback();

    try {
      if (editor.mode === "create") {
        await dispatch(
          createCustomField({
            tripId,
            field,
          }),
        ).unwrap();

        setSuccess("Custom field created successfully.");
      } else {
        await dispatch(
          updateCustomField({
            tripId,
            fieldId: editor.field.id,
            field,
          }),
        ).unwrap();

        setSuccess("Custom field updated successfully.");
      }

      setEditor(null);
    } catch (err) {
      setError(
        typeof err === "string"
          ? err
          : err?.message || "Failed to save custom field.",
      );
    } finally {
      requestPending.current = false;
      setIsSaving(false);
    }
  };

  const handleDelete = async (field) => {
    if (requestPending.current || editor) {
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to permanently delete "${field.question}"?`,
    );

    if (!confirmed) {
      return;
    }

    requestPending.current = true;
    setIsSaving(true);
    clearFeedback();

    try {
      await dispatch(
        deleteCustomField({
          tripId,
          fieldId: field.id,
        }),
      ).unwrap();

      setSuccess("Custom field deleted successfully.");
    } catch (err) {
      setError(
        typeof err === "string"
          ? err
          : err?.message || "Failed to delete custom field.",
      );
    } finally {
      requestPending.current = false;
      setIsSaving(false);
    }
  };

  const fields = customFields ?? [];

  return (
    <section
      className="custom-field-manager"
      aria-label="Custom Registration Fields"
      aria-busy={isSaving}
    >
      <div className="custom-field-manager-header">
        <h2>Custom Registration Fields</h2>

        <button
          type="button"
          disabled={isSaving || Boolean(editor)}
          onClick={handleAdd}
        >
          + Add Custom Field
        </button>
      </div>

      <p className="custom-field-manager-description">
        Create additional registration questions specific to this trip.
      </p>

      {fields.length === 0 && !editor && (
        <p className="custom-field-empty">
          No custom registration fields have been created for this trip.
        </p>
      )}

      <div className="custom-field-list">
        {fields.map((field) => (
          <article key={field.id} className="custom-field-card">
            <div className="custom-field-card-header">
              <h3>{field.question}</h3>

              <div className="custom-field-card-actions">
                <button
                  type="button"
                  className="custom-field-secondary-button"
                  disabled={isSaving || Boolean(editor)}
                  aria-label={`Edit ${field.question}`}
                  onClick={() => handleEdit(field)}
                >
                  Edit
                </button>

                <button
                  type="button"
                  className="delete-button"
                  disabled={isSaving || Boolean(editor)}
                  aria-label={`Delete ${field.question}`}
                  onClick={() => handleDelete(field)}
                >
                  Delete
                </button>
              </div>
            </div>

            <div className="custom-field-metadata">
              <span>
                <strong>Type:</strong>{" "}
                {CUSTOM_FIELD_TYPE_LABELS[field.type] ?? field.type}
              </span>

              <span>
                <strong>Applies To:</strong>{" "}
                {CUSTOM_FIELD_SCOPE_LABELS[field.scope ?? "BOTH"]}
              </span>

              <span>
                <strong>{field.required ? "Required" : "Optional"}</strong>
              </span>
            </div>

            {field.type === CUSTOM_FIELD_TYPES.TEXT && (
              <p className="custom-field-details">
                Maximum text length: {field.maxLength}
              </p>
            )}

            {isChoiceField(field.type) && (
              <div className="custom-field-details">
                <strong>Answer Options</strong>

                <ul className="custom-field-option-list">
                  {(field.options ?? []).map((option) => (
                    <li key={option.id}>{option.label}</li>
                  ))}
                </ul>
              </div>
            )}
          </article>
        ))}
      </div>

      {editor && (
        <CustomFieldEditor
          key={editor.field?.id ?? "new-custom-field"}
          field={editor.field}
          onSave={handleSave}
          onCancel={handleCancel}
          isSaving={isSaving}
        />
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

export default CustomFieldManager;
