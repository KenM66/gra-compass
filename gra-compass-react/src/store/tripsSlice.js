import {
  createAsyncThunk,
  createSlice,
  isPending,
  isFulfilled,
  isRejected,
} from "@reduxjs/toolkit";
import tripsData from "../data/mockTrips";
import { API_BASE_URL } from "../config/api";

export const fetchTrips = createAsyncThunk("trips/fetchTrips", async () => {
  const response = await fetch("http://localhost:8080/api/trips");

  if (!response.ok) {
    throw new Error("Failed to load trips");
  }

  return response.json();
});

export const createTrip = createAsyncThunk("trips/createTrip", async (trip) => {
  const response = await fetch("http://localhost:8080/api/trips", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(trip),
  });

  if (!response.ok) {
    throw new Error("Failed to create trip");
  }

  return response.json();
});

export const saveTrip = createAsyncThunk(
  "trips/saveTrip",
  async ({ id, changes }) => {
    const response = await fetch(`http://localhost:8080/api/trips/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(changes),
    });

    if (!response.ok) {
      throw new Error("Failed to update trip");
    }

    return response.json();
  },
);

export const pauseRegistrations = createAsyncThunk(
  "trips/pauseRegistrations",
  async (id) => {
    const response = await fetch(
      `http://localhost:8080/api/trips/${id}/pause-registrations`,
      {
        method: "PUT",
      },
    );

    if (!response.ok) {
      throw new Error("Failed to pause registrations");
    }

    return response.json();
  },
);

export const resumeRegistrations = createAsyncThunk(
  "trips/resumeRegistrations",
  async (id) => {
    const response = await fetch(
      `http://localhost:8080/api/trips/${id}/resume-registrations`,
      {
        method: "PUT",
      },
    );

    if (!response.ok) {
      throw new Error("Failed to resume registrations");
    }

    return response.json();
  },
);

export const uploadTripImage = createAsyncThunk(
  "trips/uploadTripImage",
  async ({ id, file }, { rejectWithValue }) => {
    const formData = new FormData();

    formData.append("image", file);

    const response = await fetch(`${API_BASE_URL}/api/trips/${id}/image`, {
      method: "PUT",
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => null);

      return rejectWithValue(error?.message || "Failed to upload trip image.");
    }

    return response.json();
  },
);

export const removeTripImage = createAsyncThunk(
  "trips/removeTripImage",
  async (id, { rejectWithValue }) => {
    const response = await fetch(`${API_BASE_URL}/api/trips/${id}/image`, {
      method: "DELETE",
    });

    if (!response.ok) {
      const error = await response.json().catch(() => null);

      return rejectWithValue(error?.message || "Failed to remove trip image.");
    }

    return response.json();
  },
);

const customFieldRequest = async (tripId, method, fieldId, field) => {
  const baseUrl = `${API_BASE_URL}/api/trips/${tripId}/custom-fields`;

  const url = fieldId ? `${baseUrl}/${fieldId}` : baseUrl;

  const options = { method };

  if (field !== undefined) {
    options.headers = {
      "Content-Type": "application/json",
    };

    options.body = JSON.stringify(field);
  }

  const response = await fetch(url, options);

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);

    throw new Error(
      errorBody?.message || `Custom field request failed (${response.status})`,
    );
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
};

export const fetchCustomFields = createAsyncThunk(
  "trips/fetchCustomFields",
  async (tripId) => {
    const customFields = await customFieldRequest(tripId, "GET");

    return { tripId, customFields };
  },
);

export const createCustomField = createAsyncThunk(
  "trips/createCustomField",
  async ({ tripId, field }) => {
    const customField = await customFieldRequest(
      tripId,
      "POST",
      undefined,
      field,
    );

    return { tripId, customField };
  },
);

export const updateCustomField = createAsyncThunk(
  "trips/updateCustomField",
  async ({ tripId, fieldId, field }) => {
    const customField = await customFieldRequest(tripId, "PUT", fieldId, field);

    return { tripId, customField };
  },
);

export const deleteCustomField = createAsyncThunk(
  "trips/deleteCustomField",
  async ({ tripId, fieldId }) => {
    await customFieldRequest(tripId, "DELETE", fieldId);

    return { tripId, fieldId };
  },
);

const trackedTripRequests = [
  fetchTrips,
  createTrip,
  saveTrip,
  pauseRegistrations,
  resumeRegistrations,
  uploadTripImage,
  removeTripImage,
  fetchCustomFields,
  createCustomField,
  updateCustomField,
  deleteCustomField,
];

const getTripRequestKey = (action) => {
  if (
    action.type.startsWith(`${fetchTrips.typePrefix}/`) ||
    action.type.startsWith(`${createTrip.typePrefix}/`)
  ) {
    return "global";
  }

  const arg = action.meta.arg;

  return typeof arg === "string" ? arg : (arg.tripId ?? arg.id);
};

const initialState = {
  items: tripsData,
  status: "idle",
  error: null,
  pendingRequestsByTrip: {},
};

const tripsSlice = createSlice({
  name: "trips",
  initialState,
  reducers: {
    addTrip: (state, action) => {
      state.items.push(action.payload);
    },

    updateTrip: (state, action) => {
      const { id, changes } = action.payload;

      const trip = state.items.find((trip) => trip.id === id);

      if (trip) {
        Object.assign(trip, changes);
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchTrips.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(fetchTrips.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.items = action.payload;
      })
      .addCase(fetchTrips.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.error.message;
      })
      .addCase(createTrip.fulfilled, (state, action) => {
        state.items.push(action.payload);
      })
      .addCase(saveTrip.fulfilled, (state, action) => {
        const updatedTrip = action.payload;

        const index = state.items.findIndex(
          (trip) => trip.id === updatedTrip.id,
        );

        if (index !== -1) {
          state.items[index] = updatedTrip;
        }
      })
      .addCase(pauseRegistrations.fulfilled, (state, action) => {
        const updatedTrip = action.payload;

        const index = state.items.findIndex(
          (trip) => trip.id === updatedTrip.id,
        );

        if (index !== -1) {
          state.items[index] = updatedTrip;
        }
      })
      .addCase(resumeRegistrations.fulfilled, (state, action) => {
        const updatedTrip = action.payload;

        const index = state.items.findIndex(
          (trip) => trip.id === updatedTrip.id,
        );

        if (index !== -1) {
          state.items[index] = updatedTrip;
        }
      })
      .addCase(uploadTripImage.fulfilled, (state, action) => {
        const trip = state.items.find((trip) => trip.id === action.payload.id);

        if (trip) {
          trip.imageUrl = action.payload.imageUrl ?? null;
        }
      })
      .addCase(removeTripImage.fulfilled, (state, action) => {
        const trip = state.items.find((trip) => trip.id === action.payload.id);

        if (trip) {
          trip.imageUrl = null;
        }
      })
      .addCase(fetchCustomFields.fulfilled, (state, action) => {
        const { tripId, customFields } = action.payload;

        const trip = state.items.find((trip) => trip.id === tripId);

        if (trip) {
          trip.customFields = customFields;
        }
      })
      .addCase(createCustomField.fulfilled, (state, action) => {
        const { tripId, customField } = action.payload;

        const trip = state.items.find((trip) => trip.id === tripId);

        if (!trip) {
          return;
        }

        trip.customFields ??= [];

        if (!trip.customFields.some((field) => field.id === customField.id)) {
          trip.customFields.push(customField);
        }
      })
      .addCase(updateCustomField.fulfilled, (state, action) => {
        const { tripId, customField } = action.payload;

        const trip = state.items.find((trip) => trip.id === tripId);

        if (!trip) {
          return;
        }

        trip.customFields ??= [];

        const index = trip.customFields.findIndex(
          (field) => field.id === customField.id,
        );

        if (index !== -1) {
          trip.customFields[index] = customField;
        }
      })
      .addCase(deleteCustomField.fulfilled, (state, action) => {
        const { tripId, fieldId } = action.payload;

        const trip = state.items.find((trip) => trip.id === tripId);

        if (trip) {
          trip.customFields = (trip.customFields ?? []).filter(
            (field) => field.id !== fieldId,
          );
        }
      })
      .addMatcher(isPending(...trackedTripRequests), (state, action) => {
        const requestKey = getTripRequestKey(action);

        state.pendingRequestsByTrip ??= {};
        state.pendingRequestsByTrip[requestKey] ??= {};

        state.pendingRequestsByTrip[requestKey][action.meta.requestId] = true;
      })
      .addMatcher(
        (action) =>
          isFulfilled(...trackedTripRequests)(action) ||
          isRejected(...trackedTripRequests)(action),
        (state, action) => {
          const requestKey = getTripRequestKey(action);

          const pendingRequests = state.pendingRequestsByTrip?.[requestKey];

          if (!pendingRequests) {
            return;
          }

          delete pendingRequests[action.meta.requestId];

          if (Object.keys(pendingRequests).length === 0) {
            delete state.pendingRequestsByTrip[requestKey];
          }
        },
      );
  },
});

export const selectTripRequestsPending = (state, tripId) => {
  const pendingRequests = state.trips.pendingRequestsByTrip ?? {};

  return (
    Object.keys(pendingRequests.global ?? {}).length > 0 ||
    Object.keys(pendingRequests[tripId] ?? {}).length > 0
  );
};

export const { addTrip, updateTrip } = tripsSlice.actions;

export default tripsSlice.reducer;
