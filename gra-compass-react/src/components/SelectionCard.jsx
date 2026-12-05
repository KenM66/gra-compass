import { useState } from "react";

const SelectionCard = ({
  selection,
  handleSaveEdit,
  handleSaveSelectionEdit,
  handleDeleteSelection,
  handleDeleteActivity,
  handleToggleActive,
  handleAddSession,
  getSessionRegistrationCount,
}) => {
  const [editingSelectionId, setEditingSelectionId] = useState(null);
  const [editSelectionType, setEditSelectionType] = useState("");
  const [editSelectionName, setEditSelectionName] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editSessionDate, setEditSessionDate] = useState("");
  const [editSessionTime, setEditSessionTime] = useState("");
  const [editMaxCapacity, setEditMaxCapacity] = useState("");
  const [addingSessionToId, setAddingSessionToId] = useState(null);
  const [additionalSessionDate, setAdditionalSessionDate] = useState("");
  const [additionalSessionTime, setAdditionalSessionTime] = useState("");
  const [additionalSessionCapacity, setAdditionalSessionCapacity] =
    useState("");
  const [selectedSessionId, setSelectedSessionId] = useState(
    selection.sessions?.[0]?.id,
  );
  const [isTogglingActive, setIsTogglingActive] = useState(false);
  const [isDeletingActivity, setIsDeletingActivity] = useState(false);

  const handleEditClick = (session) => {
    setEditingId(session.id);
    setEditSessionDate(session.date || "");
    setEditSessionTime(session.time || "");
    setEditMaxCapacity(session.maxCapacity ?? "");
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditSessionDate("");
    setEditSessionTime("");
    setEditMaxCapacity("");
  };

  const selectedSession = selection.sessions?.find(
    (session) => session.id === selectedSessionId,
  );

  const registeredCount = selectedSession
    ? getSessionRegistrationCount(selection.id, selectedSession.id)
    : 0;

  return (
    <div className="selection-card">
      {editingId === selectedSession?.id ? (
        <>
          <input
            type="date"
            value={editSessionDate}
            onChange={(event) => setEditSessionDate(event.target.value)}
          />

          <input
            type="time"
            value={editSessionTime}
            onChange={(event) => setEditSessionTime(event.target.value)}
          />

          <input
            type="number"
            min="1"
            step="1"
            placeholder="Max capacity"
            value={editMaxCapacity}
            onChange={(event) => setEditMaxCapacity(event.target.value)}
          />

          <div className="selection-actions">
            <button
              onClick={async () => {
                const saveSuccessful = await handleSaveEdit(
                  selection.id,
                  selectedSession.id,
                  editSessionDate,
                  editSessionTime,
                  editMaxCapacity,
                );

                if (saveSuccessful) {
                  setEditingId(null);
                  setEditSessionDate("");
                  setEditSessionTime("");
                  setEditMaxCapacity("");
                }
              }}
            >
              Save
            </button>

            <button onClick={handleCancelEdit}>Cancel</button>
          </div>
        </>
      ) : (
        <>
          {editingSelectionId === selection.id ? (
            <div className="edit-selection-form">
              <input
                type="text"
                value={editSelectionType}
                onChange={(event) => setEditSelectionType(event.target.value)}
                placeholder="Selection type"
              />

              <input
                type="text"
                value={editSelectionName}
                onChange={(event) => setEditSelectionName(event.target.value)}
                placeholder="Selection name"
              />

              <div className="selection-actions">
                <button
                  onClick={() => {
                    const saved = handleSaveSelectionEdit(
                      selection.id,
                      editSelectionType,
                      editSelectionName,
                    );

                    if (saved) {
                      setEditingSelectionId(null);
                      setEditSelectionType("");
                      setEditSelectionName("");
                    }
                  }}
                >
                  Save
                </button>

                <button
                  onClick={() => {
                    setEditingSelectionId(null);
                    setEditSelectionType("");
                    setEditSelectionName("");
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="details-section-header">
              <p>
                <strong>{selection.type}:</strong> {selection.name}
              </p>

              <button
                className="edit-button"
                onClick={() => {
                  setEditingSelectionId(selection.id);
                  setEditSelectionType(selection.type);
                  setEditSelectionName(selection.name);
                }}
              >
                Edit Excursion
              </button>
            </div>
          )}
          {selection.sessions?.length > 0 ? (
            <div className="session-selector">
              <label>
                <strong>Session</strong>
              </label>

              <select
                value={selectedSessionId ?? selection.sessions[0].id}
                onChange={(event) =>
                  setSelectedSessionId(Number(event.target.value))
                }
              >
                {selection.sessions.map((session) => (
                  <option key={session.id} value={session.id}>
                    {session.date} — {session.time}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <p>No sessions available.</p>
          )}
          {selectedSession && (
            <>
              <p>
                <strong>Capacity:</strong>{" "}
                {selectedSession.maxCapacity ?? "No limit"}
              </p>

              <p>
                <strong>Registered:</strong> {registeredCount}
              </p>

              <p>
                <strong>Remaining:</strong>{" "}
                {selectedSession.maxCapacity
                  ? selectedSession.maxCapacity - registeredCount
                  : "No limit"}
              </p>

              {selectedSession.maxCapacity &&
                registeredCount >= selectedSession.maxCapacity && (
                  <p className="selection-full">FULL</p>
                )}
              <div className="selection-actions">
                <button
                  className="edit-button"
                  onClick={() => handleEditClick(selectedSession)}
                >
                  Edit Session
                </button>

                <button
                  className="delete-button"
                  onClick={async () => {
                    const deleteSuccessful = await handleDeleteSelection(
                      selection.id,
                      selectedSession.id,
                    );

                    if (deleteSuccessful) {
                      setSelectedSessionId(null);
                    }
                  }}
                >
                  Delete Session
                </button>

                <button
                  className={
                    selectedSession.active
                      ? "deactivate-button"
                      : "activate-button"
                  }
                  disabled={isTogglingActive}
                  onClick={async () => {
                    if (isTogglingActive) return;

                    setIsTogglingActive(true);

                    try {
                      await handleToggleActive(
                        selection.id,
                        selectedSession.id,
                      );
                    } finally {
                      setIsTogglingActive(false);
                    }
                  }}
                >
                  {isTogglingActive
                    ? "Saving..."
                    : selectedSession.active
                      ? "Deactivate"
                      : "Activate"}
                </button>

                <p>
                  <strong>Status:</strong>{" "}
                  {selectedSession.active ? "Active" : "Inactive"}
                </p>
              </div>
            </>
          )}
          <div className="selection-actions">
            <button
              className="edit-button"
              disabled={isDeletingActivity}
              onClick={() => setAddingSessionToId(selection.id)}
            >
              Add Session
            </button>

            {selection.sessions?.length === 0 && (
              <button
                type="button"
                className="delete-button"
                disabled={
                  isDeletingActivity || addingSessionToId === selection.id
                }
                onClick={async () => {
                  if (isDeletingActivity) return;

                  setIsDeletingActivity(true);

                  try {
                    await handleDeleteActivity(selection.id);
                  } finally {
                    setIsDeletingActivity(false);
                  }
                }}
              >
                {isDeletingActivity ? "Deleting..." : "Delete Excursion"}
              </button>
            )}
          </div>
          {addingSessionToId === selection.id && (
            <div className="add-session-form">
              <input
                type="date"
                value={additionalSessionDate}
                onChange={(event) =>
                  setAdditionalSessionDate(event.target.value)
                }
              />

              <input
                type="time"
                value={additionalSessionTime}
                onChange={(event) =>
                  setAdditionalSessionTime(event.target.value)
                }
              />

              <input
                type="number"
                min="1"
                step="1"
                placeholder="Max capacity"
                value={additionalSessionCapacity}
                onChange={(event) =>
                  setAdditionalSessionCapacity(event.target.value)
                }
              />

              <div className="selection-actions">
                <button
                  onClick={async () => {
                    const newSessionId = await handleAddSession(
                      selection.id,
                      additionalSessionDate,
                      additionalSessionTime,
                      additionalSessionCapacity,
                    );

                    if (newSessionId) {
                      setSelectedSessionId(newSessionId);
                      setAddingSessionToId(null);
                      setAdditionalSessionDate("");
                      setAdditionalSessionTime("");
                      setAdditionalSessionCapacity("");
                    }
                  }}
                >
                  Add Session
                </button>

                <button
                  onClick={() => {
                    setAddingSessionToId(null);
                    setAdditionalSessionDate("");
                    setAdditionalSessionTime("");
                    setAdditionalSessionCapacity("");
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}{" "}
        </>
      )}
    </div>
  );
};

export default SelectionCard;
