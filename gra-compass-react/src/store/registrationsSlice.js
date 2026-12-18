import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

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

const initialState = {
  byTrip: {},
  status: "idle",
  error: null,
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
      );
  },
});

export default registrationsSlice.reducer;
