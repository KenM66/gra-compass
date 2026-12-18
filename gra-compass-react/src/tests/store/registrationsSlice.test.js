import { configureStore } from "@reduxjs/toolkit";
import { afterEach, describe, expect, it, vi } from "vitest";

import registrationsReducer, {
  switchTravelerActivitySession,
  switchGuestActivitySession,
  deactivateTraveler,
  reactivateTraveler,
  createRegistration,
} from "../../store/registrationsSlice";

const TRIP_ID = "trip123";
const TRAVELER_NUMBER = 1047;
const ACTIVITY_ID = "activity123";
const CURRENT_SESSION_ID = 1;
const NEW_SESSION_ID = 2;

const BASE_URL = `http://localhost:8080/api/trips/${TRIP_ID}/registrations/${TRAVELER_NUMBER}`;

const switchArguments = {
  tripId: TRIP_ID,
  travelerNumber: TRAVELER_NUMBER,
  activityId: ACTIVITY_ID,
  currentSessionId: CURRENT_SESSION_ID,
  newSessionId: NEW_SESSION_ID,
};

const activationArguments = {
  tripId: TRIP_ID,
  travelerNumber: TRAVELER_NUMBER,
};

const originalRegistration = {
  id: "registration123",
  tripId: TRIP_ID,
  travelerNumber: TRAVELER_NUMBER,
  firstName: "Robert",
  lastName: "Henderson",
  activities: [
    {
      activityId: ACTIVITY_ID,
      sessionId: CURRENT_SESSION_ID,
    },
  ],
  guest: {
    firstName: "Amanda",
    lastName: "Henderson",
    activities: [
      {
        activityId: ACTIVITY_ID,
        sessionId: CURRENT_SESSION_ID,
      },
    ],
  },
};

const updatedTravelerRegistration = {
  ...originalRegistration,
  activities: [
    {
      activityId: ACTIVITY_ID,
      sessionId: NEW_SESSION_ID,
    },
  ],
};

const updatedGuestRegistration = {
  ...originalRegistration,
  guest: {
    ...originalRegistration.guest,
    activities: [
      {
        activityId: ACTIVITY_ID,
        sessionId: NEW_SESSION_ID,
      },
    ],
  },
};

const activeRegistration = {
  ...originalRegistration,
  isActive: true,
  bringingGuest: false,
  guest: null,
  activities: [],
};

const inactiveRegistration = {
  ...activeRegistration,
  isActive: false,
};

const createTestStore = (registration = originalRegistration) =>
  configureStore({
    reducer: {
      registrations: registrationsReducer,
    },
    preloadedState: {
      registrations: {
        byTrip: {
          [TRIP_ID]: [structuredClone(registration)],
        },
        status: "succeeded",
        error: null,
      },
    },
  });

const mockSuccessfulResponse = (registration) => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => registration,
    }),
  );
};

const mockConflictResponse = () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: false,
      status: 409,
    }),
  );
};

const getStoredRegistration = (store) =>
  store.getState().registrations.byTrip[TRIP_ID][0];

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("registrationsSlice", () => {
  describe("createRegistration", () => {
    const newRegistration = {
      id: "new-registration",
      tripId: TRIP_ID,
      travelerNumber: 1048,
      firstName: "Add",
      lastName: "Info",
      isActive: true,
      bringingGuest: false,
      guest: null,
      activities: [],
    };

    it("calls the manual registration creation endpoint", async () => {
      const store = createTestStore();

      mockSuccessfulResponse(newRegistration);

      const result = await store.dispatch(createRegistration(TRIP_ID)).unwrap();

      expect(fetch).toHaveBeenCalledTimes(1);

      expect(fetch).toHaveBeenCalledWith(
        `http://localhost:8080/api/trips/${TRIP_ID}/registrations`,
        {
          method: "POST",
        },
      );

      expect(result).toEqual({
        tripId: TRIP_ID,
        registration: newRegistration,
      });
    });

    it("adds the new registration while preserving existing registrations", async () => {
      const store = createTestStore();

      mockSuccessfulResponse(newRegistration);

      await store.dispatch(createRegistration(TRIP_ID)).unwrap();

      expect(store.getState().registrations.byTrip[TRIP_ID]).toEqual([
        originalRegistration,
        newRegistration,
      ]);
    });

    it("initializes the registration list for a new trip", async () => {
      const store = configureStore({
        reducer: {
          registrations: registrationsReducer,
        },
        preloadedState: {
          registrations: {
            byTrip: {},
            status: "idle",
            error: null,
          },
        },
      });

      mockSuccessfulResponse(newRegistration);

      await store.dispatch(createRegistration(TRIP_ID)).unwrap();

      expect(store.getState().registrations.byTrip[TRIP_ID]).toEqual([
        newRegistration,
      ]);
    });

    it("preserves existing registrations when creation fails", async () => {
      const store = createTestStore();

      const message =
        "Unable to assign a unique traveler number. Please retry.";

      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: false,
          status: 409,
          json: async () => ({ message }),
        }),
      );

      await expect(
        store.dispatch(createRegistration(TRIP_ID)).unwrap(),
      ).rejects.toMatchObject({ message });

      expect(store.getState().registrations.byTrip[TRIP_ID]).toEqual([
        originalRegistration,
      ]);
    });
  });
  describe("switchTravelerActivitySession", () => {
    it("calls the atomic traveler session switching endpoint", async () => {
      const store = createTestStore();

      mockSuccessfulResponse(updatedTravelerRegistration);

      const result = await store.dispatch(
        switchTravelerActivitySession(switchArguments),
      );

      expect(switchTravelerActivitySession.fulfilled.match(result)).toBe(true);

      expect(fetch).toHaveBeenCalledTimes(1);

      expect(fetch).toHaveBeenCalledWith(
        `${BASE_URL}/activities/${ACTIVITY_ID}/sessions/${CURRENT_SESSION_ID}/switch/${NEW_SESSION_ID}`,
        {
          method: "PUT",
        },
      );
    });

    it("updates the traveler reservation while preserving guest selections", async () => {
      const store = createTestStore();

      mockSuccessfulResponse(updatedTravelerRegistration);

      await store
        .dispatch(switchTravelerActivitySession(switchArguments))
        .unwrap();

      const registration = getStoredRegistration(store);

      expect(registration).toEqual(updatedTravelerRegistration);

      expect(registration.activities).toEqual([
        {
          activityId: ACTIVITY_ID,
          sessionId: NEW_SESSION_ID,
        },
      ]);

      expect(registration.guest).toEqual(originalRegistration.guest);
    });

    it("rejects a traveler session switch when the API returns HTTP 409", async () => {
      const store = createTestStore();

      mockConflictResponse();

      const result = await store.dispatch(
        switchTravelerActivitySession(switchArguments),
      );

      expect(switchTravelerActivitySession.rejected.match(result)).toBe(true);

      expect(result.error.message).toBe(
        "Failed to switch traveler activity session (409)",
      );

      expect(fetch).toHaveBeenCalledTimes(1);
    });

    it("preserves existing registration state when a traveler switch fails", async () => {
      const store = createTestStore();

      mockConflictResponse();

      await expect(
        store.dispatch(switchTravelerActivitySession(switchArguments)).unwrap(),
      ).rejects.toMatchObject({
        message: "Failed to switch traveler activity session (409)",
      });

      expect(getStoredRegistration(store)).toEqual(originalRegistration);
    });
  });

  describe("switchGuestActivitySession", () => {
    it("calls the atomic guest session switching endpoint", async () => {
      const store = createTestStore();

      mockSuccessfulResponse(updatedGuestRegistration);

      const result = await store.dispatch(
        switchGuestActivitySession(switchArguments),
      );

      expect(switchGuestActivitySession.fulfilled.match(result)).toBe(true);

      expect(fetch).toHaveBeenCalledTimes(1);

      expect(fetch).toHaveBeenCalledWith(
        `${BASE_URL}/guest/activities/${ACTIVITY_ID}/sessions/${CURRENT_SESSION_ID}/switch/${NEW_SESSION_ID}`,
        {
          method: "PUT",
        },
      );
    });

    it("updates the guest reservation while preserving traveler selections", async () => {
      const store = createTestStore();

      mockSuccessfulResponse(updatedGuestRegistration);

      await store
        .dispatch(switchGuestActivitySession(switchArguments))
        .unwrap();

      const registration = getStoredRegistration(store);

      expect(registration).toEqual(updatedGuestRegistration);

      expect(registration.guest.activities).toEqual([
        {
          activityId: ACTIVITY_ID,
          sessionId: NEW_SESSION_ID,
        },
      ]);

      expect(registration.activities).toEqual(originalRegistration.activities);
    });

    it("rejects a guest session switch when the API returns HTTP 409", async () => {
      const store = createTestStore();

      mockConflictResponse();

      const result = await store.dispatch(
        switchGuestActivitySession(switchArguments),
      );

      expect(switchGuestActivitySession.rejected.match(result)).toBe(true);

      expect(result.error.message).toBe(
        "Failed to switch guest activity session (409)",
      );

      expect(fetch).toHaveBeenCalledTimes(1);
    });

    it("preserves existing registration state when a guest switch fails", async () => {
      const store = createTestStore();

      mockConflictResponse();

      await expect(
        store.dispatch(switchGuestActivitySession(switchArguments)).unwrap(),
      ).rejects.toMatchObject({
        message: "Failed to switch guest activity session (409)",
      });

      expect(getStoredRegistration(store)).toEqual(originalRegistration);
    });
  });

  describe("deactivateTraveler", () => {
    it("calls the traveler deactivation endpoint", async () => {
      const store = createTestStore(activeRegistration);

      mockSuccessfulResponse(inactiveRegistration);

      const result = await store.dispatch(
        deactivateTraveler(activationArguments),
      );

      expect(deactivateTraveler.fulfilled.match(result)).toBe(true);

      expect(fetch).toHaveBeenCalledTimes(1);

      expect(fetch).toHaveBeenCalledWith(`${BASE_URL}/deactivate`, {
        method: "PUT",
      });
    });

    it("updates the stored registration to inactive", async () => {
      const store = createTestStore(activeRegistration);

      mockSuccessfulResponse(inactiveRegistration);

      await store.dispatch(deactivateTraveler(activationArguments)).unwrap();

      expect(getStoredRegistration(store)).toEqual(inactiveRegistration);
    });

    it.each([
      "Remove the guest before deactivating the traveler.",
      "Cancel all activity reservations before deactivating the traveler.",
      "Registration changed concurrently. Please retry.",
    ])("preserves the API conflict message: %s", async (message) => {
      const store = createTestStore(activeRegistration);

      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: false,
          status: 409,
          json: async () => ({ message }),
        }),
      );

      await expect(
        store.dispatch(deactivateTraveler(activationArguments)).unwrap(),
      ).rejects.toMatchObject({ message });

      expect(getStoredRegistration(store)).toEqual(activeRegistration);
    });

    it("handles an error response without a JSON body", async () => {
      const store = createTestStore(activeRegistration);

      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: false,
          status: 404,
          json: async () => {
            throw new SyntaxError("Unexpected end of JSON input");
          },
        }),
      );

      await expect(
        store.dispatch(deactivateTraveler(activationArguments)).unwrap(),
      ).rejects.toMatchObject({
        message: "Failed to deactivate traveler (404)",
      });

      expect(getStoredRegistration(store)).toEqual(activeRegistration);
    });
  });

  describe("reactivateTraveler", () => {
    it("calls the traveler reactivation endpoint", async () => {
      const store = createTestStore(inactiveRegistration);

      mockSuccessfulResponse(activeRegistration);

      const result = await store.dispatch(
        reactivateTraveler(activationArguments),
      );

      expect(reactivateTraveler.fulfilled.match(result)).toBe(true);

      expect(fetch).toHaveBeenCalledTimes(1);

      expect(fetch).toHaveBeenCalledWith(`${BASE_URL}/reactivate`, {
        method: "PUT",
      });
    });

    it("updates the stored registration to active", async () => {
      const store = createTestStore(inactiveRegistration);

      mockSuccessfulResponse(activeRegistration);

      await store.dispatch(reactivateTraveler(activationArguments)).unwrap();

      expect(getStoredRegistration(store)).toEqual(activeRegistration);
    });

    it("preserves inactive status when reactivation fails", async () => {
      const store = createTestStore(inactiveRegistration);

      const message = "Registration changed concurrently. Please retry.";

      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: false,
          status: 409,
          json: async () => ({ message }),
        }),
      );

      await expect(
        store.dispatch(reactivateTraveler(activationArguments)).unwrap(),
      ).rejects.toMatchObject({ message });

      expect(getStoredRegistration(store)).toEqual(inactiveRegistration);
    });

    it("preserves inactive status when a network request fails", async () => {
      const store = createTestStore(inactiveRegistration);

      vi.stubGlobal(
        "fetch",
        vi.fn().mockRejectedValue(new Error("Failed to fetch")),
      );

      await expect(
        store.dispatch(reactivateTraveler(activationArguments)).unwrap(),
      ).rejects.toMatchObject({
        message: "Failed to fetch",
      });

      expect(getStoredRegistration(store)).toEqual(inactiveRegistration);
    });
  });
});
