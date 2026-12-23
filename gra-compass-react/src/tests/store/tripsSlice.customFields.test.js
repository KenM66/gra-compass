import { configureStore } from "@reduxjs/toolkit";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import tripsReducer, {
  fetchCustomFields,
  createCustomField,
  updateCustomField,
  deleteCustomField,
} from "../../store/tripsSlice";

import { API_BASE_URL } from "../../config/api";

const TRIP_ID = "trip123";

const BASE_URL = `${API_BASE_URL}/api/trips/${TRIP_ID}/custom-fields`;

const textField = {
  id: "text-1",
  type: "TEXT",
  question: "Additional requests?",
  required: false,
  scope: "BOTH",
  maxLength: 250,
};

const radioField = {
  id: "radio-1",
  type: "RADIO",
  question: "Shirt size?",
  required: true,
  scope: "BOTH",
  options: [
    { id: "small", label: "Small" },
    { id: "medium", label: "Medium" },
  ],
};

const checkboxField = {
  id: "checkbox-1",
  type: "CHECKBOX",
  question: "Welcome gifts?",
  required: false,
  scope: "REGISTRATION_ONLY",
  options: [
    { id: "hat", label: "Hat" },
    { id: "bag", label: "Travel Bag" },
  ],
};

const originalTrip = {
  id: TRIP_ID,
  name: "Alaska",
  destination: "Alaska",
  registrationCount: 10,
  travelerCount: 15,
  registrationCapacity: 100,
  travelerCapacity: 200,
  registrationsPaused: false,
  imageUrl: "/api/trips/trip123/image",
  customFields: [textField, radioField],
};

const otherTrip = {
  id: "trip456",
  name: "Cancun",
  customFields: [checkboxField],
};

const createTestStore = (items = [originalTrip, otherTrip]) =>
  configureStore({
    reducer: {
      trips: tripsReducer,
    },
    preloadedState: {
      trips: {
        items: structuredClone(items),
        status: "succeeded",
        error: null,
        pendingRequestsByTrip: {},
      },
    },
  });

const getStoredTrip = (store) =>
  store.getState().trips.items.find((trip) => trip.id === TRIP_ID);

describe("Custom field Redux integration", () => {
  let store;
  let fetchMock;

  beforeEach(() => {
    store = createTestStore();
    fetchMock = vi.fn();

    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const mockSuccess = (body, status = 200) => {
    fetchMock.mockResolvedValue({
      ok: true,
      status,
      json: async () => body,
    });
  };

  const mockError = (status, message) => {
    fetchMock.mockResolvedValue({
      ok: false,
      status,
      json: async () => ({ message }),
    });
  };

  describe("fetchCustomFields", () => {
    it("calls the custom fields GET endpoint", async () => {
      mockSuccess([textField, radioField]);

      const result = await store.dispatch(fetchCustomFields(TRIP_ID)).unwrap();

      expect(fetchMock).toHaveBeenCalledTimes(1);

      expect(fetchMock).toHaveBeenCalledWith(BASE_URL, { method: "GET" });

      expect(result).toEqual({
        tripId: TRIP_ID,
        customFields: [textField, radioField],
      });
    });

    it("replaces fields while preserving unrelated trip data", async () => {
      mockSuccess([checkboxField]);

      await store.dispatch(fetchCustomFields(TRIP_ID)).unwrap();

      expect(getStoredTrip(store)).toEqual({
        ...originalTrip,
        customFields: [checkboxField],
      });

      expect(store.getState().trips.items[1]).toEqual(otherTrip);
    });

    it("supports an empty custom field list", async () => {
      mockSuccess([]);

      await store.dispatch(fetchCustomFields(TRIP_ID)).unwrap();

      expect(getStoredTrip(store).customFields).toEqual([]);
    });

    it("initializes fields on a legacy trip", async () => {
      const legacyTrip = { ...originalTrip };

      delete legacyTrip.customFields;

      store = createTestStore([legacyTrip]);

      mockSuccess([textField]);

      await store.dispatch(fetchCustomFields(TRIP_ID)).unwrap();

      expect(getStoredTrip(store)).toEqual({
        ...legacyTrip,
        customFields: [textField],
      });
    });
  });

  describe("createCustomField", () => {
    it("calls POST with the correct JSON payload", async () => {
      const field = { ...checkboxField };

      delete field.id;

      mockSuccess(checkboxField, 201);

      const result = await store
        .dispatch(
          createCustomField({
            tripId: TRIP_ID,
            field,
          }),
        )
        .unwrap();

      expect(fetchMock).toHaveBeenCalledTimes(1);

      expect(fetchMock).toHaveBeenCalledWith(BASE_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(field),
      });

      expect(result).toEqual({
        tripId: TRIP_ID,
        customField: checkboxField,
      });
    });

    it("appends the field without changing other trip properties", async () => {
      mockSuccess(checkboxField, 201);

      await store
        .dispatch(
          createCustomField({
            tripId: TRIP_ID,
            field: checkboxField,
          }),
        )
        .unwrap();

      expect(getStoredTrip(store)).toEqual({
        ...originalTrip,
        customFields: [textField, radioField, checkboxField],
      });

      expect(store.getState().trips.items[1]).toEqual(otherTrip);
    });

    it("prevents duplicate field IDs", async () => {
      mockSuccess(textField, 201);

      await store
        .dispatch(
          createCustomField({
            tripId: TRIP_ID,
            field: textField,
          }),
        )
        .unwrap();

      expect(getStoredTrip(store)).toEqual(originalTrip);
    });

    it("initializes the field list when it is missing", async () => {
      const legacyTrip = { ...originalTrip };

      delete legacyTrip.customFields;

      store = createTestStore([legacyTrip]);

      mockSuccess(textField, 201);

      await store
        .dispatch(
          createCustomField({
            tripId: TRIP_ID,
            field: textField,
          }),
        )
        .unwrap();

      expect(getStoredTrip(store)).toEqual({
        ...legacyTrip,
        customFields: [textField],
      });
    });
  });

  describe("updateCustomField", () => {
    const updatedField = {
      ...radioField,
      question: "What is your shirt size?",
      options: [
        { id: "small", label: "Adult Small" },
        { id: "medium", label: "Medium" },
      ],
    };

    it("calls PUT with the field ID and JSON payload", async () => {
      mockSuccess(updatedField);

      await store
        .dispatch(
          updateCustomField({
            tripId: TRIP_ID,
            fieldId: radioField.id,
            field: updatedField,
          }),
        )
        .unwrap();

      expect(fetchMock).toHaveBeenCalledTimes(1);

      expect(fetchMock).toHaveBeenCalledWith(`${BASE_URL}/${radioField.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(updatedField),
      });
    });

    it("replaces the field in its original position", async () => {
      mockSuccess(updatedField);

      await store
        .dispatch(
          updateCustomField({
            tripId: TRIP_ID,
            fieldId: radioField.id,
            field: updatedField,
          }),
        )
        .unwrap();

      expect(getStoredTrip(store)).toEqual({
        ...originalTrip,
        customFields: [textField, updatedField],
      });

      expect(store.getState().trips.items[1]).toEqual(otherTrip);
    });

    it("does not append an unknown field during an update", async () => {
      mockSuccess(checkboxField);

      await store
        .dispatch(
          updateCustomField({
            tripId: TRIP_ID,
            fieldId: checkboxField.id,
            field: checkboxField,
          }),
        )
        .unwrap();

      expect(getStoredTrip(store)).toEqual(originalTrip);
    });
  });

  describe("deleteCustomField", () => {
    it("calls DELETE and handles an empty HTTP 204 response", async () => {
      const json = vi.fn();

      fetchMock.mockResolvedValue({
        ok: true,
        status: 204,
        json,
      });

      const result = await store
        .dispatch(
          deleteCustomField({
            tripId: TRIP_ID,
            fieldId: textField.id,
          }),
        )
        .unwrap();

      expect(fetchMock).toHaveBeenCalledTimes(1);

      expect(fetchMock).toHaveBeenCalledWith(`${BASE_URL}/${textField.id}`, {
        method: "DELETE",
      });

      expect(json).not.toHaveBeenCalled();

      expect(result).toEqual({
        tripId: TRIP_ID,
        fieldId: textField.id,
      });
    });

    it("removes only the specified field", async () => {
      mockSuccess(null, 204);

      await store
        .dispatch(
          deleteCustomField({
            tripId: TRIP_ID,
            fieldId: textField.id,
          }),
        )
        .unwrap();

      expect(getStoredTrip(store)).toEqual({
        ...originalTrip,
        customFields: [radioField],
      });

      expect(store.getState().trips.items[1]).toEqual(otherTrip);
    });

    it("preserves fields when the deleted ID is not stored", async () => {
      mockSuccess(null, 204);

      await store
        .dispatch(
          deleteCustomField({
            tripId: TRIP_ID,
            fieldId: "unknown-field",
          }),
        )
        .unwrap();

      expect(getStoredTrip(store)).toEqual(originalTrip);
    });
  });

  describe("error handling", () => {
    it.each([
      [
        400,
        "Invalid custom field.",
        () =>
          createCustomField({
            tripId: TRIP_ID,
            field: textField,
          }),
      ],
      [404, "Trip not found.", () => fetchCustomFields(TRIP_ID)],
      [
        409,
        "Cannot modify an answered custom field.",
        () =>
          updateCustomField({
            tripId: TRIP_ID,
            fieldId: textField.id,
            field: textField,
          }),
      ],
      [
        409,
        "Cannot delete an answered custom field.",
        () =>
          deleteCustomField({
            tripId: TRIP_ID,
            fieldId: textField.id,
          }),
      ],
    ])("preserves state for HTTP %i: %s", async (status, message, action) => {
      const originalState = store.getState();

      mockError(status, message);

      await expect(store.dispatch(action()).unwrap()).rejects.toMatchObject({
        message,
      });

      expect(store.getState()).toEqual(originalState);
    });

    it("provides a fallback error for a non-JSON response", async () => {
      fetchMock.mockResolvedValue({
        ok: false,
        status: 500,
        json: async () => {
          throw new SyntaxError("Invalid JSON");
        },
      });

      const originalState = store.getState();

      await expect(
        store.dispatch(fetchCustomFields(TRIP_ID)).unwrap(),
      ).rejects.toMatchObject({
        message: "Custom field request failed (500)",
      });

      expect(store.getState()).toEqual(originalState);
    });

    it("preserves state when a network request fails", async () => {
      fetchMock.mockRejectedValue(new Error("Failed to fetch"));

      const originalState = store.getState();

      await expect(
        store.dispatch(fetchCustomFields(TRIP_ID)).unwrap(),
      ).rejects.toMatchObject({
        message: "Failed to fetch",
      });

      expect(store.getState()).toEqual(originalState);
    });
  });

  describe("defensive state handling", () => {
    it.each([
      [
        "fetch",
        fetchCustomFields,
        { tripId: TRIP_ID, customFields: [textField] },
      ],
      [
        "create",
        createCustomField,
        { tripId: TRIP_ID, customField: textField },
      ],
      [
        "update",
        updateCustomField,
        { tripId: TRIP_ID, customField: textField },
      ],
      ["delete", deleteCustomField, { tripId: TRIP_ID, fieldId: textField.id }],
    ])(
      "safely ignores a %s result for a missing trip",
      (_operation, thunk, payload) => {
        store = createTestStore([otherTrip]);

        const originalState = store.getState();

        store.dispatch(thunk.fulfilled(payload, "test-request", {}));

        expect(store.getState()).toEqual(originalState);
      },
    );

    it("handles deletion on a legacy trip without fields", () => {
      const legacyTrip = { ...originalTrip };

      delete legacyTrip.customFields;

      store = createTestStore([legacyTrip]);

      store.dispatch(
        deleteCustomField.fulfilled(
          {
            tripId: TRIP_ID,
            fieldId: textField.id,
          },
          "test-request",
          {},
        ),
      );

      expect(getStoredTrip(store)).toEqual({
        ...legacyTrip,
        customFields: [],
      });
    });
  });
});
