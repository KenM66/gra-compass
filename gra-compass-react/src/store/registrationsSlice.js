import {
  createAsyncThunk,
  createSlice,
  isPending,
  isFulfilled,
  isRejected,
} from "@reduxjs/toolkit";
import { API_BASE_URL } from "../config/api";

export const fetchRegistrationsByTrip = createAsyncThunk(
  "registrations/fetchRegistrationsByTrip",
  async (tripId) => {
    const response = await fetch(
      `http://localhost:8080/api/trips/${tripId}/registrations`,
    );

    if (!response.ok) {
      throw new Error("Failed to load registrations");
    }

    return {
      tripId,
      registrations: await response.json(),
    };
  },
);

export const createRegistration = createAsyncThunk(
  "registrations/createRegistration",
  async (tripId) => {
    const response = await fetch(
      `http://localhost:8080/api/trips/${tripId}/registrations`,
      {
        method: "POST",
      },
    );

    if (!response.ok) {
      const errorBody = await response.json().catch(() => null);

      throw new Error(
        errorBody?.message ||
          `Failed to create registration (${response.status})`,
      );
    }

    return {
      tripId,
      registration: await response.json(),
    };
  },
);

export const updateRegistration = createAsyncThunk(
  "registrations/updateRegistration",
  async ({ tripId, travelerNumber, registration }) => {
    const response = await fetch(
      `http://localhost:8080/api/trips/${tripId}/registrations/${travelerNumber}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(registration),
      },
    );

    if (!response.ok) {
      throw new Error("Failed to update registration");
    }

    return {
      tripId,
      registration: await response.json(),
    };
  },
);

const changeTravelerActivation = async (
  { tripId, travelerNumber },
  operation,
) => {
  const response = await fetch(
    `http://localhost:8080/api/trips/${tripId}/registrations/${travelerNumber}/${operation}`,
    {
      method: "PUT",
    },
  );

  if (!response.ok) {
    let errorBody;

    try {
      errorBody = await response.json();
    } catch {
      errorBody = null;
    }

    throw new Error(
      errorBody?.message ||
        `Failed to ${operation} traveler (${response.status})`,
    );
  }

  return {
    tripId,
    registration: await response.json(),
  };
};

export const deactivateTraveler = createAsyncThunk(
  "registrations/deactivateTraveler",
  async (args) => changeTravelerActivation(args, "deactivate"),
);

export const reactivateTraveler = createAsyncThunk(
  "registrations/reactivateTraveler",
  async (args) => changeTravelerActivation(args, "reactivate"),
);

export const reserveGuestActivity = createAsyncThunk(
  "registrations/reserveGuestActivity",
  async ({ tripId, travelerNumber, activityId, sessionId }) => {
    const response = await fetch(
      `http://localhost:8080/api/trips/${tripId}/registrations/${travelerNumber}/guest/activities/${activityId}/sessions/${sessionId}`,
      {
        method: "PUT",
      },
    );

    if (!response.ok) {
      throw new Error(`Failed to reserve guest activity (${response.status})`);
    }

    return {
      tripId,
      registration: await response.json(),
    };
  },
);

export const cancelGuestActivity = createAsyncThunk(
  "registrations/cancelGuestActivity",
  async ({ tripId, travelerNumber, activityId, sessionId }) => {
    const response = await fetch(
      `http://localhost:8080/api/trips/${tripId}/registrations/${travelerNumber}/guest/activities/${activityId}/sessions/${sessionId}`,
      {
        method: "DELETE",
      },
    );

    if (!response.ok) {
      throw new Error("Failed to cancel guest activity");
    }

    return {
      tripId,
      registration: await response.json(),
    };
  },
);

export const reserveTravelerActivity = createAsyncThunk(
  "registrations/reserveTravelerActivity",
  async ({ tripId, travelerNumber, activityId, sessionId }) => {
    const response = await fetch(
      `http://localhost:8080/api/trips/${tripId}/registrations/${travelerNumber}/activities/${activityId}/sessions/${sessionId}`,
      {
        method: "PUT",
      },
    );

    if (!response.ok) {
      throw new Error(
        `Failed to reserve traveler activity (${response.status})`,
      );
    }

    return {
      tripId,
      registration: await response.json(),
    };
  },
);

export const cancelTravelerActivity = createAsyncThunk(
  "registrations/cancelTravelerActivity",
  async ({ tripId, travelerNumber, activityId, sessionId }) => {
    const response = await fetch(
      `http://localhost:8080/api/trips/${tripId}/registrations/${travelerNumber}/activities/${activityId}/sessions/${sessionId}`,
      {
        method: "DELETE",
      },
    );

    if (!response.ok) {
      throw new Error(
        `Failed to cancel traveler activity (${response.status})`,
      );
    }

    return {
      tripId,
      registration: await response.json(),
    };
  },
);

export const switchTravelerActivitySession = createAsyncThunk(
  "registrations/switchTravelerActivitySession",
  async ({
    tripId,
    travelerNumber,
    activityId,
    currentSessionId,
    newSessionId,
  }) => {
    const response = await fetch(
      `http://localhost:8080/api/trips/${tripId}/registrations/${travelerNumber}/activities/${activityId}/sessions/${currentSessionId}/switch/${newSessionId}`,
      {
        method: "PUT",
      },
    );

    if (!response.ok) {
      throw new Error(
        `Failed to switch traveler activity session (${response.status})`,
      );
    }

    return {
      tripId,
      registration: await response.json(),
    };
  },
);

export const switchGuestActivitySession = createAsyncThunk(
  "registrations/switchGuestActivitySession",
  async ({
    tripId,
    travelerNumber,
    activityId,
    currentSessionId,
    newSessionId,
  }) => {
    const response = await fetch(
      `http://localhost:8080/api/trips/${tripId}/registrations/${travelerNumber}/guest/activities/${activityId}/sessions/${currentSessionId}/switch/${newSessionId}`,
      {
        method: "PUT",
      },
    );

    if (!response.ok) {
      throw new Error(
        `Failed to switch guest activity session (${response.status})`,
      );
    }

    return {
      tripId,
      registration: await response.json(),
    };
  },
);

const saveCustomFieldAnswers = async (
  { tripId, travelerNumber, answers },
  guest = false,
) => {
  const guestPath = guest ? "/guest" : "";

  const response = await fetch(
    `${API_BASE_URL}/api/trips/${tripId}/registrations/${travelerNumber}${guestPath}/custom-field-answers`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(answers),
    },
  );

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);

    throw new Error(
      errorBody?.message ||
        `Failed to save custom field answers (${response.status})`,
    );
  }

  return {
    tripId,
    registration: await response.json(),
  };
};

export const saveTravelerCustomFieldAnswers = createAsyncThunk(
  "registrations/saveTravelerCustomFieldAnswers",
  async (args) => saveCustomFieldAnswers(args),
);

export const saveGuestCustomFieldAnswers = createAsyncThunk(
  "registrations/saveGuestCustomFieldAnswers",
  async (args) => saveCustomFieldAnswers(args, true),
);

const trackedRegistrationRequests = [
  fetchRegistrationsByTrip,
  createRegistration,
  updateRegistration,
  deactivateTraveler,
  reactivateTraveler,
  reserveGuestActivity,
  cancelGuestActivity,
  reserveTravelerActivity,
  cancelTravelerActivity,
  switchTravelerActivitySession,
  switchGuestActivitySession,
  saveTravelerCustomFieldAnswers,
  saveGuestCustomFieldAnswers,
];

const getRequestTripId = (action) => {
  const arg = action.meta.arg;

  return typeof arg === "string" ? arg : arg.tripId;
};

const initialState = {
  byTrip: {},
  status: "idle",
  error: null,
  pendingRequestsByTrip: {},
};

const registrationsSlice = createSlice({
  name: "registrations",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchRegistrationsByTrip.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(fetchRegistrationsByTrip.fulfilled, (state, action) => {
        const { tripId, registrations } = action.payload;

        state.status = "succeeded";
        state.byTrip[tripId] = registrations;
      })
      .addCase(fetchRegistrationsByTrip.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.error.message;
      })
      .addCase(createRegistration.fulfilled, (state, action) => {
        const { tripId, registration } = action.payload;

        if (!state.byTrip[tripId]) {
          state.byTrip[tripId] = [];
        }

        const registrations = state.byTrip[tripId];

        if (
          !registrations.some(
            (item) => item.travelerNumber === registration.travelerNumber,
          )
        ) {
          registrations.push(registration);
        }
      })
      .addCase(saveTravelerCustomFieldAnswers.fulfilled, (state, action) => {
        const { tripId, registration } = action.payload;

        const existing = state.byTrip[tripId]?.find(
          (item) => item.travelerNumber === registration.travelerNumber,
        );

        if (existing) {
          existing.customFieldAnswers = registration.customFieldAnswers ?? [];
        }
      })
      .addCase(saveGuestCustomFieldAnswers.fulfilled, (state, action) => {
        const { tripId, registration } = action.payload;

        const existing = state.byTrip[tripId]?.find(
          (item) => item.travelerNumber === registration.travelerNumber,
        );

        if (existing?.guest && registration.guest) {
          existing.guest.customFieldAnswers =
            registration.guest.customFieldAnswers ?? [];
        }
      })
      .addMatcher(
        (action) =>
          updateRegistration.fulfilled.match(action) ||
          reserveGuestActivity.fulfilled.match(action) ||
          cancelGuestActivity.fulfilled.match(action) ||
          reserveTravelerActivity.fulfilled.match(action) ||
          cancelTravelerActivity.fulfilled.match(action) ||
          switchTravelerActivitySession.fulfilled.match(action) ||
          switchGuestActivitySession.fulfilled.match(action) ||
          deactivateTraveler.fulfilled.match(action) ||
          reactivateTraveler.fulfilled.match(action),
        (state, action) => {
          const { tripId, registration } = action.payload;
          const registrations = state.byTrip[tripId];

          if (!registrations) {
            return;
          }

          const index = registrations.findIndex(
            (item) => item.travelerNumber === registration.travelerNumber,
          );

          if (index !== -1) {
            registrations[index] = registration;
          }
        },
      )
      .addMatcher(
        isPending(...trackedRegistrationRequests),
        (state, action) => {
          const tripId = getRequestTripId(action);

          state.pendingRequestsByTrip ??= {};
          state.pendingRequestsByTrip[tripId] ??= {};

          state.pendingRequestsByTrip[tripId][action.meta.requestId] = true;
        },
      )
      .addMatcher(
        (action) =>
          isFulfilled(...trackedRegistrationRequests)(action) ||
          isRejected(...trackedRegistrationRequests)(action),
        (state, action) => {
          const tripId = getRequestTripId(action);

          const pendingRequests = state.pendingRequestsByTrip?.[tripId];

          if (!pendingRequests) {
            return;
          }

          delete pendingRequests[action.meta.requestId];

          if (Object.keys(pendingRequests).length === 0) {
            delete state.pendingRequestsByTrip[tripId];
          }
        },
      );
  },
});

export const selectRegistrationRequestsPending = (state, tripId) =>
  Object.keys(state.registrations.pendingRequestsByTrip?.[tripId] ?? {})
    .length > 0;

export default registrationsSlice.reducer;
