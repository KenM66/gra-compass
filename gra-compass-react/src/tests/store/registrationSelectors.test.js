import { describe, expect, test } from "vitest";
import { selectActiveRegistrationsByTrip } from "../../store/registrationSelectors";

const activeRegistration = {
  travelerNumber: 101,
  isActive: true,
};

const inactiveRegistration = {
  travelerNumber: 202,
  isActive: false,
};

const legacyRegistration = {
  travelerNumber: 303,
};

const state = {
  registrations: {
    byTrip: {
      trip1: [activeRegistration, inactiveRegistration, legacyRegistration],
      trip2: [inactiveRegistration],
    },
  },
};

describe("selectActiveRegistrationsByTrip", () => {
  test("includes active registrations", () => {
    expect(selectActiveRegistrationsByTrip(state, "trip1")).toContain(
      activeRegistration,
    );
  });

  test("excludes inactive registrations", () => {
    expect(selectActiveRegistrationsByTrip(state, "trip1")).not.toContain(
      inactiveRegistration,
    );
  });

  test("includes legacy registrations without an activation field", () => {
    expect(selectActiveRegistrationsByTrip(state, "trip1")).toContain(
      legacyRegistration,
    );
  });

  test("returns an empty array when all registrations are inactive", () => {
    expect(selectActiveRegistrationsByTrip(state, "trip2")).toEqual([]);
  });

  test("returns an empty array for an unknown trip", () => {
    expect(selectActiveRegistrationsByTrip(state, "unknown")).toEqual([]);
  });

  test("preserves the original registration order", () => {
    expect(selectActiveRegistrationsByTrip(state, "trip1")).toEqual([
      activeRegistration,
      legacyRegistration,
    ]);
  });

  test("does not modify the original registration array", () => {
    selectActiveRegistrationsByTrip(state, "trip1");

    expect(state.registrations.byTrip.trip1).toEqual([
      activeRegistration,
      inactiveRegistration,
      legacyRegistration,
    ]);
  });

  test("returns the same result reference when registrations have not changed", () => {
    const firstResult = selectActiveRegistrationsByTrip(state, "trip1");

    const secondResult = selectActiveRegistrationsByTrip(state, "trip1");

    expect(secondResult).toBe(firstResult);
  });

  test("returns a stable empty array for missing registrations", () => {
    expect(selectActiveRegistrationsByTrip(state, "unknown")).toBe(
      selectActiveRegistrationsByTrip(state, "unknown"),
    );
  });

  test("includes a traveler after reactivation", () => {
    const updatedState = {
      registrations: {
        byTrip: {
          ...state.registrations.byTrip,
          trip1: [
            activeRegistration,
            {
              ...inactiveRegistration,
              isActive: true,
            },
            legacyRegistration,
          ],
        },
      },
    };

    expect(selectActiveRegistrationsByTrip(updatedState, "trip1")).toHaveLength(
      3,
    );
  });

  test("excludes a traveler after deactivation", () => {
    const updatedState = {
      registrations: {
        byTrip: {
          ...state.registrations.byTrip,
          trip1: [
            {
              ...activeRegistration,
              isActive: false,
            },
            inactiveRegistration,
            legacyRegistration,
          ],
        },
      },
    };

    expect(selectActiveRegistrationsByTrip(updatedState, "trip1")).toEqual([
      legacyRegistration,
    ]);
  });
});
