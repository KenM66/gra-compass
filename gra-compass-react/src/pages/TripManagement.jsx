import { useEffect, useState } from "react";
import { useParams, useSearchParams, useNavigate } from "react-router-dom";
import "../styles/TripManagement.css";
import SelectionCard from "../components/SelectionCard";
import RegistrationSummary from "../components/RegistrationSummary";
import RegistrationSettings from "../components/RegistrationSettings";
import RegistrationList from "../components/RegistrationList";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchTrips,
  saveTrip,
  pauseRegistrations,
  resumeRegistrations,
} from "../store/tripsSlice";
import {
  fetchRegistrationsByTrip,
  createRegistration,
} from "../store/registrationsSlice";
import { selectActiveRegistrationsByTrip } from "../store/registrationSelectors";
import { fetchActivities } from "../store/activitiesSlice";
import TripImageManager from "../components/TripImageManager";
import CustomFieldManager from "../components/CustomFieldManager";

const TripManagement = () => {
  const { tripId } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [isCreatingTraveler, setIsCreatingTraveler] = useState(false);
  const [creationError, setCreationError] = useState("");

  const trip = useSelector((state) =>
    state.trips.items.find((trip) => String(trip.id) === tripId),
  );

  console.log("Current trip:", trip);
  const getRegistrationStatus = () => {
    if (!trip) {
      return "CLOSED";
    }

    const today = new Date();
    const tripStartDate = new Date(trip.startDate);

    if (today >= tripStartDate) {
      return "CLOSED";
    }

    if (trip.registrationCloseDate) {
      const registrationCloseDate = new Date(
        `${trip.registrationCloseDate}T23:59:59`,
      );

      if (today > registrationCloseDate) {
        return "CLOSED";
      }
    }

    if (trip.registrationsPaused) {
      return "PAUSED";
    }

    return "OPEN";
  };

  const registrationStatus = getRegistrationStatus();

  const tripRegistrations = useSelector(
    (state) => state.registrations.byTrip[tripId] || [],
  );

  const activeRegistrations = useSelector((state) =>
    selectActiveRegistrationsByTrip(state, tripId),
  );

  const storedSelections = useSelector(
    (state) => state.activities.byTrip[tripId],
  );

  const activitiesLoading = useSelector((state) => state.activities.loading);

  const activitiesError = useSelector((state) => state.activities.error);

  const [selectionEdits, setSelectionEdits] = useState(null);

  const selections = selectionEdits ?? storedSelections ?? [];

  const setSelections = (updatedSelections) => {
    setSelectionEdits(updatedSelections);
  };

  useEffect(() => {
    dispatch(fetchTrips());
    dispatch(fetchRegistrationsByTrip(tripId));
    dispatch(fetchActivities(tripId));
  }, [dispatch, tripId]);

  const getSessionRegistrationCount = (activityId, sessionId) =>
    storedSelections
      ?.find((activity) => activity.id === activityId)
      ?.sessions?.find((session) => session.id === sessionId)?.reservedCount ??
    0;

  const travelerCount = activeRegistrations.reduce(
    (total, registration) =>
      total + 1 + (registration.bringingGuest && registration.guest ? 1 : 0),
    0,
  );

  const [editTripName, setEditTripName] = useState(trip?.name || "");
  const [editDestination, setEditDestination] = useState(
    trip?.destination || "",
  );
  const [selectedSessionIds, setSelectedSessionIds] = useState({});
  const [editingRegistrationSettings, setEditingRegistrationSettings] =
    useState(false);

  const [searchParams, setSearchParams] = useSearchParams();

  const activeTab = searchParams.get("tab") || "overview";

  const handleTabChange = (tab) => {
    if (tab === "overview") {
      setSearchParams({});
      return;
    }

    setSearchParams({ tab });
  };

  const formatDateForInput = (dateValue) => {
    if (!dateValue) return "";

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
      return "";
    }

    return date.toISOString().split("T")[0];
  };

  const formatDateForDisplay = (dateValue) => {
    if (!dateValue) return "";

    const date = new Date(`${dateValue}T00:00:00`);

    if (Number.isNaN(date.getTime())) {
      return dateValue;
    }

    return date.toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  };

  const [editStartDate, setEditStartDate] = useState(
    formatDateForInput(trip?.startDate),
  );

  const [editEndDate, setEditEndDate] = useState(
    formatDateForInput(trip?.endDate),
  );

  const [isEditingTrip, setIsEditingTrip] = useState(false);
  const [savedField, setSavedField] = useState("");

  const showSavedFeedback = (fieldName) => {
    setSavedField(fieldName);

    setTimeout(() => {
      setSavedField("");
    }, 2000);
  };

  const handleSaveTripName = () => {
    if (!editTripName.trim()) {
      alert("Trip name is required.");
      return;
    }

    dispatch(
      saveTrip({
        id: trip.id,
        changes: {
          name: editTripName.trim(),
          destination: trip.destination,
          startDate: trip.startDate,
          endDate: trip.endDate,
          registrationCapacity: trip.registrationCapacity,
          travelerCapacity: trip.travelerCapacity,
          registrationCloseDate: trip.registrationCloseDate || null,
        },
      }),
    );
    showSavedFeedback("name");
  };

  const handleSaveDestination = () => {
    if (!editDestination.trim()) {
      alert("Destination is required.");
      return;
    }

    dispatch(
      saveTrip({
        id: trip.id,
        changes: {
          name: trip.name,
          destination: editDestination.trim(),
          startDate: trip.startDate,
          endDate: trip.endDate,
          registrationCapacity: trip.registrationCapacity,
          travelerCapacity: trip.travelerCapacity,
          registrationCloseDate: trip.registrationCloseDate || null,
        },
      }),
    );

    showSavedFeedback("destination");
  };

  const handleSaveRegistrationSettings = ({
    registrationCapacity,
    travelerCapacity,
    registrationCloseDate,
  }) => {
    const newRegistrationCapacity = Number(registrationCapacity);
    const newTravelerCapacity = Number(travelerCapacity);

    if (newRegistrationCapacity < 1) {
      alert("Registration capacity must be at least 1.");
      return;
    }

    if (newTravelerCapacity < 1) {
      alert("Traveler capacity must be at least 1.");
      return;
    }
    if (newTravelerCapacity < newRegistrationCapacity) {
      alert("Traveler capacity cannot be lower than registration capacity.");
      return;
    }

    if (newRegistrationCapacity < activeRegistrations.length) {
      alert(
        `Registration capacity cannot be lower than the ${activeRegistrations.length} existing registrations.`,
      );
      return;
    }

    if (newTravelerCapacity < travelerCount) {
      alert(
        `Traveler capacity cannot be lower than the ${travelerCount} existing travelers.`,
      );
      return;
    }

    dispatch(
      saveTrip({
        id: trip.id,
        changes: {
          name: trip.name,
          destination: trip.destination,
          startDate: trip.startDate,
          endDate: trip.endDate,
          registrationCapacity: newRegistrationCapacity,
          travelerCapacity: newTravelerCapacity,
          registrationCloseDate: registrationCloseDate || null,
        },
      }),
    );

    setEditingRegistrationSettings(false);
  };

  const handleSaveStartDate = () => {
    if (!editStartDate) {
      alert("Start date is required.");
      return;
    }

    dispatch(
      saveTrip({
        id: trip.id,
        changes: {
          name: trip.name,
          destination: trip.destination,
          startDate: editStartDate,
          endDate: trip.endDate,
          registrationCapacity: trip.registrationCapacity,
          travelerCapacity: trip.travelerCapacity,
          registrationCloseDate: trip.registrationCloseDate || null,
        },
      }),
    );

    showSavedFeedback("startDate");
  };

  const handleSaveEndDate = () => {
    if (!editEndDate) {
      alert("End date is required.");
      return;
    }

    if (editEndDate < editStartDate) {
      alert("End date cannot be before the start date.");
      return;
    }

    dispatch(
      saveTrip({
        id: trip.id,
        changes: {
          name: trip.name,
          destination: trip.destination,
          startDate: trip.startDate,
          endDate: editEndDate,
          registrationCapacity: trip.registrationCapacity,
          travelerCapacity: trip.travelerCapacity,
          registrationCloseDate: trip.registrationCloseDate || null,
        },
      }),
    );

    showSavedFeedback("endDate");
  };

  const [newType, setNewType] = useState("");
  const [newName, setNewName] = useState("");

  const [newMaxCapacity, setNewMaxCapacity] = useState("");

  const [newSessionDate, setNewSessionDate] = useState("");
  const [newSessionTime, setNewSessionTime] = useState("");

  if (!trip) {
    return (
      <main className="trip-management">
        <p>Loading trip...</p>
      </main>
    );
  }

  const handleCreateTraveler = async () => {
    if (isCreatingTraveler) {
      return;
    }

    setIsCreatingTraveler(true);
    setCreationError("");

    try {
      const { registration } = await dispatch(
        createRegistration(tripId),
      ).unwrap();

      dispatch(fetchTrips());

      navigate(`/trips/${tripId}/registrations/${registration.travelerNumber}`);
    } catch (error) {
      setCreationError(error.message || "Failed to create traveler.");

      setIsCreatingTraveler(false);
    }
  };

  const handleAddSelection = async () => {
    if (
      !newType.trim() ||
      !newName.trim() ||
      !newSessionDate ||
      !newSessionTime
    ) {
      alert(
        "Selection type, name, session date, and session time are required.",
      );
      return;
    }

    const capacity = Number(newMaxCapacity);

    if (!Number.isInteger(capacity) || capacity < 1) {
      alert("Max capacity must be at least 1.");
      return;
    }

    try {
      const activityResponse = await fetch(
        `http://localhost:8080/api/trips/${tripId}/activities`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            type: newType.trim(),
            name: newName.trim(),
          }),
        },
      );

      if (!activityResponse.ok) {
        throw new Error("Failed to create activity.");
      }

      const activity = await activityResponse.json();

      const sessionResponse = await fetch(
        `http://localhost:8080/api/trips/${tripId}/activities/${activity.id}/sessions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            date: newSessionDate,
            time: newSessionTime,
            maxCapacity: capacity,
            active: true,
          }),
        },
      );

      if (!sessionResponse.ok) {
        throw new Error(
          "Activity created, but its first session could not be saved.",
        );
      }

      await dispatch(fetchActivities(tripId)).unwrap();
      setSelectionEdits(null);

      setNewType("");
      setNewName("");
      setNewMaxCapacity("");
      setNewSessionDate("");
      setNewSessionTime("");
    } catch (error) {
      alert(error.message);
    }
  };

  const handleDeleteActivity = async (selectionId) => {
    const selection = storedSelections?.find((item) => item.id === selectionId);

    if (!selection) {
      alert("Activity not found.");
      return false;
    }

    if (!Array.isArray(selection.sessions) || selection.sessions.length !== 0) {
      alert("All sessions must be deleted before deleting this excursion.");
      return false;
    }

    const confirmed = window.confirm(
      `Are you sure you want to permanently delete "${selection.name}"?`,
    );

    if (!confirmed) {
      return false;
    }

    try {
      const response = await fetch(
        `http://localhost:8080/api/trips/${tripId}/activities/${selectionId}`,
        {
          method: "DELETE",
        },
      );

      if (response.status === 404) {
        alert("This excursion could not be found.");
        return false;
      }

      if (response.status === 409) {
        alert(
          "This excursion cannot be deleted because it still has sessions or traveler or guest reservations.",
        );
        return false;
      }

      if (!response.ok) {
        throw new Error(
          `Failed to delete excursion (HTTP ${response.status}).`,
        );
      }

      await dispatch(fetchActivities(tripId)).unwrap();
      setSelectionEdits(null);

      return true;
    } catch (error) {
      alert(error.message);
      return false;
    }
  };

  const handleDeleteSelection = async (selectionId, sessionId) => {
    const selection = selections.find((item) => item.id === selectionId);

    const session = selection?.sessions.find((item) => item.id === sessionId);

    if (!session) {
      alert("Session not found.");
      return false;
    }

    const registeredCount = getSessionRegistrationCount(
      selectionId,
      session.id,
    );

    if (registeredCount > 0) {
      alert(
        `This session cannot be deleted because ${registeredCount} people are already registered for it.`,
      );
      return false;
    }

    const confirmed = window.confirm(
      "Are you sure you want to permanently delete this session?",
    );

    if (!confirmed) {
      return false;
    }

    try {
      const response = await fetch(
        `http://localhost:8080/api/trips/${tripId}/activities/${selectionId}/sessions/${sessionId}`,
        {
          method: "DELETE",
        },
      );

      if (response.status === 409) {
        alert(
          "This session cannot be deleted because travelers or guests are registered for it.",
        );
        return false;
      }

      if (!response.ok) {
        throw new Error(`Failed to delete session (HTTP ${response.status}).`);
      }

      await dispatch(fetchActivities(tripId)).unwrap();
      setSelectionEdits(null);

      return true;
    } catch (error) {
      alert(error.message);
      return false;
    }
  };

  const handleToggleActive = async (selectionId, sessionId) => {
    const selection = storedSelections?.find((item) => item.id === selectionId);

    const currentSession = selection?.sessions.find(
      (session) => session.id === sessionId,
    );

    if (!currentSession) {
      alert("Session not found.");
      return false;
    }

    try {
      const response = await fetch(
        `http://localhost:8080/api/trips/${tripId}/activities/${selectionId}/sessions/${sessionId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            id: currentSession.id,
            date: currentSession.date,
            time: currentSession.time,
            maxCapacity: currentSession.maxCapacity,
            active: !currentSession.active,
          }),
        },
      );

      if (!response.ok) {
        throw new Error(
          `Failed to update session status (HTTP ${response.status}).`,
        );
      }

      await dispatch(fetchActivities(tripId)).unwrap();
      setSelectionEdits(null);

      return true;
    } catch (error) {
      alert(error.message);
      return false;
    }
  };

  const handlePauseRegistrations = () => {
    dispatch(pauseRegistrations(trip.id));
  };

  const handleResumeRegistrations = () => {
    dispatch(resumeRegistrations(trip.id));
  };

  const handleAddSession = async (
    selectionId,
    sessionDate,
    sessionTime,
    sessionCapacity,
  ) => {
    if (!sessionDate || !sessionTime) {
      alert("Session date and time are required.");
      return false;
    }

    const capacity = sessionCapacity ? Number(sessionCapacity) : null;

    if (capacity !== null && (!Number.isInteger(capacity) || capacity < 1)) {
      alert("Max capacity must be at least 1.");
      return false;
    }

    try {
      const response = await fetch(
        `http://localhost:8080/api/trips/${tripId}/activities/${selectionId}/sessions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            date: sessionDate,
            time: sessionTime,
            maxCapacity: capacity,
            active: true,
          }),
        },
      );

      if (!response.ok) {
        throw new Error(`Failed to create session (HTTP ${response.status}).`);
      }

      const createdSession = await response.json();

      await dispatch(fetchActivities(tripId)).unwrap();
      setSelectionEdits(null);

      return createdSession.id;
    } catch (error) {
      alert(error.message);
      return false;
    }
  };

  const handleSaveSelectionEdit = (
    selectionId,
    selectionType,
    selectionName,
  ) => {
    if (!selectionType.trim() || !selectionName.trim()) {
      alert("Selection type and name are required.");
      return false;
    }

    const updatedSelections = selections.map((selection) =>
      selection.id === selectionId
        ? {
            ...selection,
            type: selectionType.trim(),
            name: selectionName.trim(),
          }
        : selection,
    );

    setSelections(updatedSelections);
    return true;
  };

  const handleSaveEdit = async (
    selectionId,
    sessionId,
    sessionDate,
    sessionTime,
    maxCapacity,
  ) => {
    if (!sessionDate || !sessionTime) {
      alert("Session date and time are required.");
      return false;
    }

    const selection = selections.find((item) => item.id === selectionId);

    const currentSession = selection?.sessions.find(
      (session) => session.id === sessionId,
    );

    if (!currentSession) {
      alert("Session not found.");
      return false;
    }

    const newCapacity = Number(maxCapacity);

    if (
      !String(maxCapacity).trim() ||
      !Number.isInteger(newCapacity) ||
      newCapacity < 1
    ) {
      alert("Max capacity must be at least 1.");
      return false;
    }

    const registeredCount = getSessionRegistrationCount(
      selectionId,
      currentSession.id,
    );

    if (newCapacity < registeredCount) {
      alert(
        `Capacity cannot be lower than the ${registeredCount} people already registered.`,
      );
      return false;
    }

    try {
      const response = await fetch(
        `http://localhost:8080/api/trips/${tripId}/activities/${selectionId}/sessions/${sessionId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            id: currentSession.id,
            date: sessionDate,
            time: sessionTime,
            maxCapacity: newCapacity,
            active: currentSession.active,
          }),
        },
      );

      if (!response.ok) {
        throw new Error(`Failed to update session (HTTP ${response.status}).`);
      }

      await dispatch(fetchActivities(tripId)).unwrap();
      setSelectionEdits(null);

      return true;
    } catch (error) {
      alert(error.message);
      return false;
    }
  };

  return (
    <main className="trip-management-page">
      {isEditingTrip && (
        <div className="trip-edit-section">
          <div className="trip-details-edit">
            <label htmlFor="editTripName">Trip Name</label>
            <input
              id="editTripName"
              type="text"
              value={savedField === "name" ? "Saved!" : editTripName}
              onChange={(event) => setEditTripName(event.target.value)}
              className={savedField === "name" ? "saved-input" : ""}
              disabled={savedField === "name"}
            />

            <button type="button" onClick={handleSaveTripName}>
              Save
            </button>
          </div>

          <div className="trip-details-edit">
            <label htmlFor="editDestination">Destination</label>
            <input
              id="editDestination"
              type="text"
              value={savedField === "destination" ? "Saved!" : editDestination}
              onChange={(event) => setEditDestination(event.target.value)}
              className={savedField === "destination" ? "saved-input" : ""}
              disabled={savedField === "destination"}
            />
            <button type="button" onClick={handleSaveDestination}>
              Save
            </button>
          </div>

          <div className="trip-details-edit">
            <label htmlFor="editStartDate">Start Date</label>

            <input
              id="editStartDate"
              type="date"
              value={editStartDate}
              onChange={(event) => setEditStartDate(event.target.value)}
              className={savedField === "startDate" ? "saved-input" : ""}
            />
            <button type="button" onClick={handleSaveStartDate}>
              Save
            </button>
          </div>

          <div className="trip-details-edit">
            <label htmlFor="editEndDate">End Date</label>

            <input
              id="editEndDate"
              type="date"
              value={editEndDate}
              onChange={(event) => setEditEndDate(event.target.value)}
              className={savedField === "endDate" ? "saved-input" : ""}
            />
            <button type="button" onClick={handleSaveEndDate}>
              Save
            </button>
          </div>
          <TripImageManager
            key={trip.id}
            tripId={trip.id}
            imageUrl={trip.imageUrl}
          />
          <button type="button" onClick={() => setIsEditingTrip(false)}>
            Done Editing
          </button>
        </div>
      )}

      <h1>{trip?.name || "Trip Management"}</h1>
      <p>{trip?.destination}</p>
      <div className="trip-summary-date-row">
        <p>
          {formatDateForDisplay(trip?.startDate)} -{" "}
          {formatDateForDisplay(trip?.endDate)}
        </p>

        <button
          type="button"
          className="edit-trip-summary-button"
          onClick={() => setIsEditingTrip(true)}
        >
          Edit Trip
        </button>
      </div>
      <div className="trip-management-tabs">
        <button
          type="button"
          className={activeTab === "overview" ? "active" : ""}
          onClick={() => handleTabChange("overview")}
        >
          Overview
        </button>

        <button
          type="button"
          className={activeTab === "registrations" ? "active" : ""}
          onClick={() => handleTabChange("registrations")}
        >
          Registrations
        </button>

        <button
          type="button"
          className={activeTab === "selections" ? "active" : ""}
          onClick={() => handleTabChange("selections")}
        >
          Trip Selections
        </button>
      </div>
      {activeTab === "overview" &&
        (editingRegistrationSettings ? (
          <RegistrationSettings
            registrationCapacity={trip?.registrationCapacity}
            travelerCapacity={trip?.travelerCapacity}
            registrationCloseDate={trip?.registrationCloseDate}
            registrationsPaused={trip?.registrationsPaused ?? false}
            onSave={handleSaveRegistrationSettings}
            onCancel={() => setEditingRegistrationSettings(false)}
            onPause={handlePauseRegistrations}
            onResume={handleResumeRegistrations}
          />
        ) : (
          <RegistrationSummary
            status={registrationStatus}
            registrationCount={activeRegistrations.length}
            travelerCount={travelerCount}
            registrationCloseDate={trip?.registrationCloseDate}
            onEditSettings={() => setEditingRegistrationSettings(true)}
          />
        ))}
      {activeTab === "overview" &&
        !editingRegistrationSettings &&
        !isEditingTrip && (
          <CustomFieldManager
            key={trip.id}
            tripId={trip.id}
            customFields={trip.customFields ?? []}
          />
        )}
      {activeTab === "registrations" && (
        <section className="trip-management-registrations">
          <h2>Registrations</h2>

          <button
            type="button"
            onClick={handleCreateTraveler}
            disabled={isCreatingTraveler}
            style={{ marginBottom: "16px" }}
          >
            {isCreatingTraveler ? "Creating Traveler..." : "New Traveler"}
          </button>

          {creationError && <p role="alert">{creationError}</p>}

          <RegistrationList tripId={tripId} registrations={tripRegistrations} />
        </section>
      )}
      {activeTab === "selections" && (
        <section>
          <h2>Available Trip Selections</h2>

          {activitiesLoading && <p>Loading activities...</p>}
          {activitiesError && <p role="alert">{activitiesError}</p>}
          {selections.map((selection) => (
            <SelectionCard
              key={selection.id}
              selection={selection}
              selectedSessionIds={selectedSessionIds}
              setSelectedSessionIds={setSelectedSessionIds}
              handleSaveSelectionEdit={handleSaveSelectionEdit}
              handleDeleteSelection={handleDeleteSelection}
              handleDeleteActivity={handleDeleteActivity}
              handleToggleActive={handleToggleActive}
              handleAddSession={handleAddSession}
              handleSaveEdit={handleSaveEdit}
              getSessionRegistrationCount={getSessionRegistrationCount}
            />
          ))}
          <div className="add-selection-form">
            <input
              type="text"
              placeholder="Selection type"
              value={newType}
              onChange={(event) => setNewType(event.target.value)}
            />

            <input
              type="text"
              placeholder="Selection name"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
            />
            <input
              type="date"
              value={newSessionDate}
              onChange={(event) => setNewSessionDate(event.target.value)}
            />

            <input
              type="time"
              value={newSessionTime}
              onChange={(event) => setNewSessionTime(event.target.value)}
            />

            <input
              type="number"
              min="1"
              placeholder="Max capacity"
              value={newMaxCapacity}
              onChange={(event) => setNewMaxCapacity(event.target.value)}
            />

            <button onClick={handleAddSelection}>Add Selection</button>
          </div>
        </section>
      )}
    </main>
  );
};

export default TripManagement;
