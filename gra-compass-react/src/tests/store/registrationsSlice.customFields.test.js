import { configureStore } from "@reduxjs/toolkit";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import registrationsReducer, {
  saveTravelerCustomFieldAnswers,
  saveGuestCustomFieldAnswers,
} from "../../store/registrationsSlice";

import { API_BASE_URL } from "../../config/api";

const TRIP_ID = "trip123";
const TRAVELER_NUMBER = 1001;

const BASE_URL = `${API_BASE_URL}/api/trips/${TRIP_ID}/registrations/${TRAVELER_NUMBER}`;

const originalTravelerAnswers = [
  {
    customFieldId: "text-1",
    answers: ["Original traveler answer"],
  },
];

const originalGuestAnswers = [
  {
    customFieldId: "text-1",
    answers: ["Original guest answer"],
  },
];

const updatedTravelerAnswers = [
  {
    customFieldId: "text-1",
    answers: ["Updated traveler answer"],
  },
  {
    customFieldId: "radio-1",
    answers: ["medium"],
  },
  {
    customFieldId: "checkbox-1",
    answers: ["hat", "bag"],
  },
];

const updatedGuestAnswers = [
  {
    customFieldId: "text-1",
    answers: ["Updated guest answer"],
  },
  {
    customFieldId: "radio-1",
    answers: ["small"],
  },
];

const originalRegistration = {
  id: "registration123",
  tripId: TRIP_ID,
  travelerNumber: TRAVELER_NUMBER,
  firstName: "John",
  lastName: "Smith",
  email: "john@example.com",
  isActive: true,
  bringingGuest: true,
  activities: [
    {
      activityId: "activity-1",
      sessionId: 1,
    },
  ],
  customFieldAnswers: originalTravelerAnswers,
  guest: {
    firstName: "Jane",
    lastName: "Smith",
    email: "jane@example.com",
    activities: [
      {
        activityId: "activity-2",
        sessionId: 2,
      },
    ],
    customFieldAnswers: originalGuestAnswers,
  },
};

const otherRegistration = {
  id: "registration456",
  tripId: TRIP_ID,
  travelerNumber: 1002,
  firstName: "Robert",
  lastName: "Jones",
  isActive: true,
  bringingGuest: false,
  guest: null,
  activities: [],
  customFieldAnswers: [],
};

const otherTripRegistration = {
  ...otherRegistration,
  id: "registration789",
  tripId: "trip456",
  travelerNumber: TRAVELER_NUMBER,
};

const originalByTrip = {
  [TRIP_ID]: [originalRegistration, otherRegistration],
  trip456: [otherTripRegistration],
};

const createTestStore = (byTrip = originalByTrip) =>
  configureStore({
    reducer: {
      registrations: registrationsReducer,
    },
    preloadedState: {
      registrations: {
        byTrip: structuredClone(byTrip),
        status: "succeeded",
        error: null,
        pendingRequestsByTrip: {},
      },
    },
  });

const getStoredRegistration = (store) =>
  store.getState().registrations.byTrip[TRIP_ID][0];

const requestArguments = (answers) => ({
  tripId: TRIP_ID,
  travelerNumber: TRAVELER_NUMBER,
  answers,
});

describe("Custom field answer Redux integration", () => {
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

  const mockSuccess = (registration) => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => registration,
    });
  };

  const mockError = (status, message) => {
    fetchMock.mockResolvedValue({
      ok: false,
      status,
      json: async () => ({ message }),
    });
  };

  describe("saveTravelerCustomFieldAnswers", () => {
    it("calls the traveler answer endpoint with JSON", async () => {
      const updated = {
        ...originalRegistration,
        customFieldAnswers: updatedTravelerAnswers,
      };

      mockSuccess(updated);

      const result = await store
        .dispatch(
          saveTravelerCustomFieldAnswers(
            requestArguments(updatedTravelerAnswers),
          ),
        )
        .unwrap();

      expect(fetchMock).toHaveBeenCalledTimes(1);

      expect(fetchMock).toHaveBeenCalledWith(
        `${BASE_URL}/custom-field-answers`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(updatedTravelerAnswers),
        },
      );

      expect(result).toEqual({
        tripId: TRIP_ID,
        registration: updated,
      });
    });

    it("updates traveler answers while preserving all other properties", async () => {
      mockSuccess({
        ...originalRegistration,
        customFieldAnswers: updatedTravelerAnswers,
      });

      await store
        .dispatch(
          saveTravelerCustomFieldAnswers(
            requestArguments(updatedTravelerAnswers),
          ),
        )
        .unwrap();

      expect(getStoredRegistration(store)).toEqual({
        ...originalRegistration,
        customFieldAnswers: updatedTravelerAnswers,
      });
    });

    it("ignores stale unrelated data in the API response", async () => {
      mockSuccess({
        ...originalRegistration,
        firstName: "Outdated Name",
        isActive: false,
        activities: [],
        customFieldAnswers: updatedTravelerAnswers,
        guest: {
          ...originalRegistration.guest,
          customFieldAnswers: [],
        },
      });

      await store
        .dispatch(
          saveTravelerCustomFieldAnswers(
            requestArguments(updatedTravelerAnswers),
          ),
        )
        .unwrap();

      expect(getStoredRegistration(store)).toEqual({
        ...originalRegistration,
        customFieldAnswers: updatedTravelerAnswers,
      });
    });

    it("clears traveler answers without clearing guest answers", async () => {
      mockSuccess({
        ...originalRegistration,
        customFieldAnswers: [],
      });

      await store
        .dispatch(saveTravelerCustomFieldAnswers(requestArguments([])))
        .unwrap();

      expect(fetchMock).toHaveBeenCalledWith(
        `${BASE_URL}/custom-field-answers`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: "[]",
        },
      );

      expect(getStoredRegistration(store)).toEqual({
        ...originalRegistration,
        customFieldAnswers: [],
      });
    });

    it("initializes answers on a legacy registration", async () => {
      const legacyRegistration = {
        ...originalRegistration,
      };

      delete legacyRegistration.customFieldAnswers;

      store = createTestStore({
        [TRIP_ID]: [legacyRegistration],
      });

      mockSuccess({
        ...legacyRegistration,
        customFieldAnswers: updatedTravelerAnswers,
      });

      await store
        .dispatch(
          saveTravelerCustomFieldAnswers(
            requestArguments(updatedTravelerAnswers),
          ),
        )
        .unwrap();

      expect(getStoredRegistration(store)).toEqual({
        ...legacyRegistration,
        customFieldAnswers: updatedTravelerAnswers,
      });
    });

    it("normalizes missing response answers to an empty array", async () => {
      const response = { ...originalRegistration };

      delete response.customFieldAnswers;

      mockSuccess(response);

      await store
        .dispatch(saveTravelerCustomFieldAnswers(requestArguments([])))
        .unwrap();

      expect(getStoredRegistration(store)).toEqual({
        ...originalRegistration,
        customFieldAnswers: [],
      });
    });
  });

  describe("saveGuestCustomFieldAnswers", () => {
    it("calls the guest answer endpoint with JSON", async () => {
      const updated = {
        ...originalRegistration,
        guest: {
          ...originalRegistration.guest,
          customFieldAnswers: updatedGuestAnswers,
        },
      };

      mockSuccess(updated);

      const result = await store
        .dispatch(
          saveGuestCustomFieldAnswers(requestArguments(updatedGuestAnswers)),
        )
        .unwrap();

      expect(fetchMock).toHaveBeenCalledTimes(1);

      expect(fetchMock).toHaveBeenCalledWith(
        `${BASE_URL}/guest/custom-field-answers`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(updatedGuestAnswers),
        },
      );

      expect(result).toEqual({
        tripId: TRIP_ID,
        registration: updated,
      });
    });

    it("updates guest answers while preserving all other properties", async () => {
      const updated = {
        ...originalRegistration,
        guest: {
          ...originalRegistration.guest,
          customFieldAnswers: updatedGuestAnswers,
        },
      };

      mockSuccess(updated);

      await store
        .dispatch(
          saveGuestCustomFieldAnswers(requestArguments(updatedGuestAnswers)),
        )
        .unwrap();

      expect(getStoredRegistration(store)).toEqual(updated);
    });

    it("ignores stale traveler and guest profile data", async () => {
      mockSuccess({
        ...originalRegistration,
        firstName: "Outdated Traveler",
        customFieldAnswers: [],
        isActive: false,
        activities: [],
        guest: {
          ...originalRegistration.guest,
          firstName: "Outdated Guest",
          activities: [],
          customFieldAnswers: updatedGuestAnswers,
        },
      });

      await store
        .dispatch(
          saveGuestCustomFieldAnswers(requestArguments(updatedGuestAnswers)),
        )
        .unwrap();

      expect(getStoredRegistration(store)).toEqual({
        ...originalRegistration,
        guest: {
          ...originalRegistration.guest,
          customFieldAnswers: updatedGuestAnswers,
        },
      });
    });

    it("clears guest answers without clearing traveler answers", async () => {
      const updated = {
        ...originalRegistration,
        guest: {
          ...originalRegistration.guest,
          customFieldAnswers: [],
        },
      };

      mockSuccess(updated);

      await store
        .dispatch(saveGuestCustomFieldAnswers(requestArguments([])))
        .unwrap();

      expect(fetchMock).toHaveBeenCalledWith(
        `${BASE_URL}/guest/custom-field-answers`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: "[]",
        },
      );

      expect(getStoredRegistration(store)).toEqual(updated);
    });

    it("initializes answers on a legacy guest", async () => {
      const legacyGuest = {
        ...originalRegistration.guest,
      };

      delete legacyGuest.customFieldAnswers;

      const legacyRegistration = {
        ...originalRegistration,
        guest: legacyGuest,
      };

      store = createTestStore({
        [TRIP_ID]: [legacyRegistration],
      });

      const updated = {
        ...legacyRegistration,
        guest: {
          ...legacyGuest,
          customFieldAnswers: updatedGuestAnswers,
        },
      };

      mockSuccess(updated);

      await store
        .dispatch(
          saveGuestCustomFieldAnswers(requestArguments(updatedGuestAnswers)),
        )
        .unwrap();

      expect(getStoredRegistration(store)).toEqual(updated);
    });

    it("normalizes missing guest response answers to an empty array", async () => {
      const guest = {
        ...originalRegistration.guest,
      };

      delete guest.customFieldAnswers;

      mockSuccess({
        ...originalRegistration,
        guest,
      });

      await store
        .dispatch(saveGuestCustomFieldAnswers(requestArguments([])))
        .unwrap();

      expect(getStoredRegistration(store)).toEqual({
        ...originalRegistration,
        guest: {
          ...originalRegistration.guest,
          customFieldAnswers: [],
        },
      });
    });
  });

  describe("registration isolation", () => {
    it.each([
      ["traveler", saveTravelerCustomFieldAnswers],
      ["guest", saveGuestCustomFieldAnswers],
    ])(
      "preserves other registrations and trips during a %s save",
      async (_person, thunk) => {
        mockSuccess({
          ...originalRegistration,
          customFieldAnswers: updatedTravelerAnswers,
          guest: {
            ...originalRegistration.guest,
            customFieldAnswers: updatedGuestAnswers,
          },
        });

        await store.dispatch(thunk(requestArguments([]))).unwrap();

        const byTrip = store.getState().registrations.byTrip;

        expect(byTrip[TRIP_ID][1]).toEqual(otherRegistration);

        expect(byTrip.trip456).toEqual([otherTripRegistration]);
      },
    );

    it("preserves both answer lists after sequential independent saves", async () => {
      mockSuccess({
        ...originalRegistration,
        customFieldAnswers: updatedTravelerAnswers,
      });

      await store
        .dispatch(
          saveTravelerCustomFieldAnswers(
            requestArguments(updatedTravelerAnswers),
          ),
        )
        .unwrap();

      mockSuccess({
        ...originalRegistration,
        guest: {
          ...originalRegistration.guest,
          customFieldAnswers: updatedGuestAnswers,
        },
      });

      await store
        .dispatch(
          saveGuestCustomFieldAnswers(requestArguments(updatedGuestAnswers)),
        )
        .unwrap();

      expect(getStoredRegistration(store)).toEqual({
        ...originalRegistration,
        customFieldAnswers: updatedTravelerAnswers,
        guest: {
          ...originalRegistration.guest,
          customFieldAnswers: updatedGuestAnswers,
        },
      });
    });
  });

  describe("error handling", () => {
    it.each([
      [400, "Invalid traveler answer.", saveTravelerCustomFieldAnswers],
      [400, "Field does not apply to guests.", saveGuestCustomFieldAnswers],
      [404, "Registration not found.", saveTravelerCustomFieldAnswers],
      [404, "Trip not found.", saveGuestCustomFieldAnswers],
      [
        409,
        "Custom fields changed concurrently. Please retry.",
        saveTravelerCustomFieldAnswers,
      ],
      [409, "Registration does not have a guest.", saveGuestCustomFieldAnswers],
    ])("preserves state for HTTP %i: %s", async (status, message, thunk) => {
      const originalState = store.getState();

      mockError(status, message);

      await expect(
        store.dispatch(thunk(requestArguments([]))).unwrap(),
      ).rejects.toMatchObject({ message });

      expect(store.getState()).toEqual(originalState);
    });

    it.each([
      ["traveler", saveTravelerCustomFieldAnswers],
      ["guest", saveGuestCustomFieldAnswers],
    ])(
      "provides a fallback error for a non-JSON %s response",
      async (_person, thunk) => {
        fetchMock.mockResolvedValue({
          ok: false,
          status: 500,
          json: async () => {
            throw new SyntaxError("Invalid JSON");
          },
        });

        const originalState = store.getState();

        await expect(
          store.dispatch(thunk(requestArguments([]))).unwrap(),
        ).rejects.toMatchObject({
          message: "Failed to save custom field answers (500)",
        });

        expect(store.getState()).toEqual(originalState);
      },
    );

    it.each([
      ["traveler", saveTravelerCustomFieldAnswers],
      ["guest", saveGuestCustomFieldAnswers],
    ])(
      "preserves state when a %s network request fails",
      async (_person, thunk) => {
        fetchMock.mockRejectedValue(new Error("Failed to fetch"));

        const originalState = store.getState();

        await expect(
          store.dispatch(thunk(requestArguments([]))).unwrap(),
        ).rejects.toMatchObject({
          message: "Failed to fetch",
        });

        expect(store.getState()).toEqual(originalState);
      },
    );
  });

  describe("defensive state handling", () => {
    it.each([
      ["traveler", saveTravelerCustomFieldAnswers],
      ["guest", saveGuestCustomFieldAnswers],
    ])("ignores a %s result when the trip is not stored", (_person, thunk) => {
      store = createTestStore({
        trip456: [otherTripRegistration],
      });

      const originalState = store.getState();

      store.dispatch(
        thunk.fulfilled(
          {
            tripId: TRIP_ID,
            registration: originalRegistration,
          },
          "test-request",
          {},
        ),
      );

      expect(store.getState()).toEqual(originalState);
    });

    it.each([
      ["traveler", saveTravelerCustomFieldAnswers],
      ["guest", saveGuestCustomFieldAnswers],
    ])(
      "ignores a %s result when the registration is not stored",
      (_person, thunk) => {
        store = createTestStore({
          [TRIP_ID]: [otherRegistration],
        });

        const originalState = store.getState();

        store.dispatch(
          thunk.fulfilled(
            {
              tripId: TRIP_ID,
              registration: originalRegistration,
            },
            "test-request",
            {},
          ),
        );

        expect(store.getState()).toEqual(originalState);
      },
    );

    it("does not recreate a missing guest from an API response", () => {
      store = createTestStore({
        [TRIP_ID]: [
          {
            ...originalRegistration,
            bringingGuest: false,
            guest: null,
          },
        ],
      });

      const originalState = store.getState();

      store.dispatch(
        saveGuestCustomFieldAnswers.fulfilled(
          {
            tripId: TRIP_ID,
            registration: originalRegistration,
          },
          "test-request",
          {},
        ),
      );

      expect(store.getState()).toEqual(originalState);
    });

    it("preserves the existing guest when the response has no guest", () => {
      const originalState = store.getState();

      store.dispatch(
        saveGuestCustomFieldAnswers.fulfilled(
          {
            tripId: TRIP_ID,
            registration: {
              ...originalRegistration,
              guest: null,
            },
          },
          "test-request",
          {},
        ),
      );

      expect(store.getState()).toEqual(originalState);
    });
  });
});
