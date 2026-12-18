import { render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import tripsReducer from "../../store/tripsSlice";
import registrationsReducer from "../../store/registrationsSlice";
import TripManagement from "../../pages/TripManagement";
import activitiesReducer from "../../store/activitiesSlice";
import selectionsByTrip from "../../data/mockTripSelections";

const trip = {
  id: 1,
  name: "Cancun Incentive Trip",
  destination: "Cancun, Mexico",
  startDate: "2027-03-08",
  endDate: "2027-03-14",
  registrationCloseDate: "2027-02-15",
  registrationCapacity: 100,
  travelerCapacity: 150,
  registrationsPaused: false,
  imagePreview: "",
};

const registrationsByTrip = {
  1: [],
};

const mixedRegistrationsByTrip = {
  1: [
    {
      travelerNumber: 1001,
      firstName: "Robert",
      lastName: "Henderson",
      isActive: true,
      bringingGuest: true,
      guest: {
        firstName: "Amanda",
        lastName: "Henderson",
      },
    },
    {
      travelerNumber: 1002,
      firstName: "Inactive",
      lastName: "Traveler",
      isActive: false,
      bringingGuest: false,
    },
    {
      travelerNumber: 1003,
      firstName: "Snow",
      lastName: "White",
      bringingGuest: false,
    },
  ],
};

const activitiesWithReservations = (reservedCount) =>
  (selectionsByTrip[1] || []).map((activity, index) => ({
    ...activity,
    sessions: activity.sessions.map((session) => ({
      ...session,
      reservedCount: index === 0 && session.id === 101 ? reservedCount : 0,
    })),
  }));

const newManualRegistration = {
  id: "new-registration",
  tripId: "1",
  travelerNumber: 1004,
  firstName: "Add",
  lastName: "Info",
  isActive: true,
  bringingGuest: false,
  guest: null,
  activities: [],
};

const registrationCreationUrl =
  "http://localhost:8080/api/trips/1/registrations";

const renderTripManagement = ({
  testTrips = [trip],
  testRegistrationsByTrip = registrationsByTrip,
  initialEntry = "/trips/1/manage",
  mutationResponse = {},
  testActivities = selectionsByTrip[1] || [],
  sessionUpdateStatus = 200,
  sessionUpdateGate = null,
  activityDeleteStatus = 204,
  activityDeleteGate = null,
  registrationCreationStatus = 201,
  registrationCreationGate = null,
} = {}) => {
  let savedActivities = structuredClone(testActivities);
  vi.stubGlobal(
    "fetch",
    vi.fn((url, options) => {
      const requestUrl = String(url);

      if (requestUrl === "http://localhost:8080/api/trips") {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(testTrips),
        });
      }
      if (requestUrl.endsWith("/registrations") && options?.method === "POST") {
        const completeCreation = () => {
          if (registrationCreationStatus >= 400) {
            return {
              ok: false,
              status: registrationCreationStatus,
              json: async () => ({
                message: "Unable to create registration.",
              }),
            };
          }

          return {
            ok: true,
            status: registrationCreationStatus,
            json: async () => newManualRegistration,
          };
        };

        return registrationCreationGate
          ? registrationCreationGate.then(completeCreation)
          : Promise.resolve(completeCreation());
      }

      if (requestUrl.endsWith("/registrations")) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(testRegistrationsByTrip[1] || []),
        });
      }

      if (requestUrl.endsWith("/activities") && !options?.method) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(savedActivities),
        });
      }

      if (requestUrl.endsWith("/activities") && options?.method === "POST") {
        const body = JSON.parse(options.body);

        const activity = {
          id: "new-activity-1",
          tripId: 1,
          type: body.type,
          name: body.name,
          sessions: [],
        };

        savedActivities = [...savedActivities, activity];

        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(activity),
        });
      }

      if (
        requestUrl.includes("/activities/") &&
        requestUrl.endsWith("/sessions") &&
        options?.method === "POST"
      ) {
        const body = JSON.parse(options.body);
        const activityId = requestUrl.split("/activities/")[1].split("/")[0];

        const session = {
          id: 201,
          reservedCount: 0,
          ...body,
        };

        savedActivities = savedActivities.map((activity) =>
          String(activity.id) === activityId
            ? { ...activity, sessions: [...activity.sessions, session] }
            : activity,
        );

        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(session),
        });
      }

      if (requestUrl.includes("/activities/") && options?.method === "PUT") {
        const body = JSON.parse(options.body);

        const activityId = requestUrl.split("/activities/")[1].split("/")[0];

        const sessionId = requestUrl.split("/sessions/")[1];

        const completeUpdate = () => {
          if (sessionUpdateStatus >= 400) {
            return {
              ok: false,
              status: sessionUpdateStatus,
            };
          }

          savedActivities = savedActivities.map((activity) =>
            String(activity.id) === activityId
              ? {
                  ...activity,
                  sessions: activity.sessions.map((session) =>
                    String(session.id) === sessionId
                      ? { ...session, ...body }
                      : session,
                  ),
                }
              : activity,
          );

          return {
            ok: true,
            status: sessionUpdateStatus,
            json: () => Promise.resolve(body),
          };
        };

        return sessionUpdateGate
          ? sessionUpdateGate.then(completeUpdate)
          : Promise.resolve(completeUpdate());
      }

      if (
        requestUrl.includes("/activities/") &&
        requestUrl.includes("/sessions/") &&
        options?.method === "DELETE"
      ) {
        const activityId = requestUrl.split("/activities/")[1].split("/")[0];

        const sessionId = requestUrl.split("/sessions/")[1];

        savedActivities = savedActivities.map((activity) =>
          String(activity.id) === activityId
            ? {
                ...activity,
                sessions: activity.sessions.filter(
                  (session) => String(session.id) !== sessionId,
                ),
              }
            : activity,
        );

        return Promise.resolve({
          ok: true,
          status: 204,
        });
      }
      if (
        /\/activities\/[^/]+$/.test(requestUrl) &&
        options?.method === "DELETE"
      ) {
        const activityId = requestUrl.split("/activities/")[1];

        const completeDeletion = () => {
          if (activityDeleteStatus >= 400) {
            return {
              ok: false,
              status: activityDeleteStatus,
            };
          }

          savedActivities = savedActivities.filter(
            (activity) => String(activity.id) !== activityId,
          );

          return {
            ok: true,
            status: activityDeleteStatus,
          };
        };

        return activityDeleteGate
          ? activityDeleteGate.then(completeDeletion)
          : Promise.resolve(completeDeletion());
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(mutationResponse),
      });
    }),
  );
  const store = configureStore({
    reducer: {
      trips: tripsReducer,
      registrations: registrationsReducer,
      activities: activitiesReducer,
    },
    preloadedState: {
      trips: {
        items: testTrips,
      },
      registrations: {
        byTrip: testRegistrationsByTrip,
        status: "idle",
        error: null,
      },
      activities: {
        byTrip: {
          1: structuredClone(testActivities),
        },
        loading: false,
        error: null,
      },
    },
  });

  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route
            path="/trips/:tripId/manage"
            element={<TripManagement trips={testTrips} />}
          />
          <Route
            path="/trips/1/registrations/1004"
            element={<h1>New Traveler Registration Details</h1>}
          />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );

  return { store };
};

const createDeletionTestActivities = () => [
  {
    id: "empty-activity",
    type: "Excursion",
    name: "Island Sightseeing Tour",
    sessions: [],
  },
  {
    id: "occupied-activity",
    type: "Excursion",
    name: "Catamaran Adventure",
    sessions: [
      {
        id: 101,
        date: "2027-03-09",
        time: "10:00",
        maxCapacity: 25,
        reservedCount: 3,
        active: true,
      },
    ],
  },
  {
    id: "inactive-activity",
    type: "Excursion",
    name: "Pirate Adventure",
    sessions: [
      {
        id: 102,
        date: "2027-03-10",
        time: "14:00",
        maxCapacity: 20,
        reservedCount: 0,
        active: false,
      },
    ],
  },
];

const activityDeleteUrl =
  "http://localhost:8080/api/trips/1/activities/empty-activity";

const getActivityCard = (name) =>
  screen.getByText(name).closest(".selection-card");

describe("TripManagement", () => {
  test("creates a new traveler and navigates to registration details", async () => {
    const user = userEvent.setup();

    const { store } = renderTripManagement({
      initialEntry: "/trips/1/manage?tab=registrations",
    });

    await user.click(screen.getByRole("button", { name: "New Traveler" }));

    expect(
      await screen.findByRole("heading", {
        name: "New Traveler Registration Details",
      }),
    ).toBeInTheDocument();

    expect(fetch).toHaveBeenCalledWith(registrationCreationUrl, {
      method: "POST",
    });

    expect(store.getState().registrations.byTrip[1]).toContainEqual(
      newManualRegistration,
    );

    expect(
      screen.queryByRole("button", { name: "New Traveler" }),
    ).not.toBeInTheDocument();
  });

  test("prevents duplicate traveler creation while the request is pending", async () => {
    const user = userEvent.setup();

    let completeRequest;

    const registrationCreationGate = new Promise((resolve) => {
      completeRequest = resolve;
    });

    renderTripManagement({
      registrationCreationGate,
      initialEntry: "/trips/1/manage?tab=registrations",
    });

    try {
      await user.click(screen.getByRole("button", { name: "New Traveler" }));

      const creatingButton = screen.getByRole("button", {
        name: "Creating Traveler...",
      });

      expect(creatingButton).toBeDisabled();

      await user.click(creatingButton);
      await user.click(creatingButton);

      const postRequests = fetch.mock.calls.filter(
        ([url, options]) =>
          url === registrationCreationUrl && options?.method === "POST",
      );

      expect(postRequests).toHaveLength(1);

      completeRequest();

      expect(
        await screen.findByRole("heading", {
          name: "New Traveler Registration Details",
        }),
      ).toBeInTheDocument();
    } finally {
      completeRequest();
    }
  });

  test("displays a creation error and re-enables the New Traveler button", async () => {
    const user = userEvent.setup();

    const { store } = renderTripManagement({
      registrationCreationStatus: 409,
      initialEntry: "/trips/1/manage?tab=registrations",
    });

    await user.click(screen.getByRole("button", { name: "New Traveler" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to create registration.",
    );

    expect(screen.getByRole("button", { name: "New Traveler" })).toBeEnabled();

    expect(
      screen.queryByRole("heading", {
        name: "New Traveler Registration Details",
      }),
    ).not.toBeInTheDocument();

    expect(store.getState().registrations.byTrip[1]).toEqual([]);
  });
  test("displays only active registrations in the registration summary", () => {
    renderTripManagement({
      testRegistrationsByTrip: mixedRegistrationsByTrip,
    });

    const summary = screen
      .getByRole("heading", { name: "Registration Summary" })
      .closest("section");

    const registrationCount = within(summary)
      .getByText("Registrations")
      .parentElement.querySelector("strong");

    expect(registrationCount).toHaveTextContent(/^2$/);
  });

  test("displays only active travelers including their guests", () => {
    renderTripManagement({
      testRegistrationsByTrip: mixedRegistrationsByTrip,
    });

    const summary = screen
      .getByRole("heading", { name: "Registration Summary" })
      .closest("section");

    const travelerCount = within(summary)
      .getByText("Total Travelers")
      .parentElement.querySelector("strong");

    expect(travelerCount).toHaveTextContent(/^3$/);
  });

  test("displays zero registrations and travelers when all registrations are inactive", () => {
    renderTripManagement({
      testRegistrationsByTrip: {
        1: mixedRegistrationsByTrip[1].map((registration) => ({
          ...registration,
          isActive: false,
        })),
      },
    });

    const summary = screen
      .getByRole("heading", { name: "Registration Summary" })
      .closest("section");

    const registrationCount = within(summary)
      .getByText("Registrations")
      .parentElement.querySelector("strong");

    const travelerCount = within(summary)
      .getByText("Total Travelers")
      .parentElement.querySelector("strong");

    expect(registrationCount).toHaveTextContent(/^0$/);
    expect(travelerCount).toHaveTextContent(/^0$/);
  });

  test("displays legacy registrations without an activation field as active", () => {
    renderTripManagement({
      testRegistrationsByTrip: {
        1: [
          {
            travelerNumber: 1003,
            firstName: "Snow",
            lastName: "White",
            bringingGuest: false,
          },
        ],
      },
    });

    const summary = screen
      .getByRole("heading", { name: "Registration Summary" })
      .closest("section");

    const registrationCount = within(summary)
      .getByText("Registrations")
      .parentElement.querySelector("strong");

    const travelerCount = within(summary)
      .getByText("Total Travelers")
      .parentElement.querySelector("strong");

    expect(registrationCount).toHaveTextContent(/^1$/);
    expect(travelerCount).toHaveTextContent(/^1$/);
  });
  test("allows registration capacity equal to the active registration count", async () => {
    const user = userEvent.setup();

    const { store } = renderTripManagement({
      testRegistrationsByTrip: mixedRegistrationsByTrip,
      mutationResponse: {
        ...trip,
        registrationCapacity: 2,
      },
    });

    await user.click(screen.getByRole("button", { name: "Edit Settings" }));

    const input = screen.getByLabelText("Registration Capacity");

    await user.clear(input);
    await user.type(input, "2");

    await user.click(screen.getByRole("button", { name: "Save Settings" }));

    await waitFor(() => {
      expect(
        store.getState().trips.items.find((item) => item.id === 1)
          .registrationCapacity,
      ).toBe(2);
    });
  });

  test("allows traveler capacity equal to the active traveler count including guests", async () => {
    const user = userEvent.setup();

    const { store } = renderTripManagement({
      testRegistrationsByTrip: mixedRegistrationsByTrip,
      mutationResponse: {
        ...trip,
        registrationCapacity: 3,
        travelerCapacity: 3,
      },
    });

    await user.click(screen.getByRole("button", { name: "Edit Settings" }));

    const registrationInput = screen.getByLabelText("Registration Capacity");

    const travelerInput = screen.getByLabelText("Traveler Capacity");

    await user.clear(registrationInput);
    await user.type(registrationInput, "3");

    await user.clear(travelerInput);
    await user.type(travelerInput, "3");

    await user.click(screen.getByRole("button", { name: "Save Settings" }));

    await waitFor(() => {
      expect(
        store.getState().trips.items.find((item) => item.id === 1)
          .travelerCapacity,
      ).toBe(3);
    });
  });

  test("retains inactive registration cards in the registrations tab", () => {
    renderTripManagement({
      testRegistrationsByTrip: mixedRegistrationsByTrip,
      initialEntry: "/trips/1/manage?tab=registrations",
    });

    expect(
      screen.getByRole("heading", { name: "Traveler #1001" }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", {
        name: /Traveler #1002.*Deactivated/,
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", { name: "Traveler #1003" }),
    ).toBeInTheDocument();
  });

  test("rejects registration capacity below the active registration count", async () => {
    const user = userEvent.setup();
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});

    try {
      renderTripManagement({
        testRegistrationsByTrip: mixedRegistrationsByTrip,
      });

      await user.click(screen.getByRole("button", { name: "Edit Settings" }));

      const input = screen.getByLabelText("Registration Capacity");

      await user.clear(input);
      await user.type(input, "1");

      await user.click(screen.getByRole("button", { name: "Save Settings" }));

      expect(alertSpy).toHaveBeenCalledWith(
        "Registration capacity cannot be lower than the 2 existing registrations.",
      );
    } finally {
      alertSpy.mockRestore();
    }
  });
  test("displays the trip summary", () => {
    renderTripManagement();

    expect(
      screen.getByRole("heading", {
        name: "Cancun Incentive Trip",
      }),
    ).toBeInTheDocument();

    expect(screen.getByText("Cancun, Mexico")).toBeInTheDocument();

    expect(
      screen.getByText(/March 8, 2027.*March 14, 2027/),
    ).toBeInTheDocument();
  });
  test("opens the registrations tab from the URL query parameter", () => {
    renderTripManagement({
      initialEntry: "/trips/1/manage?tab=registrations",
    });

    expect(
      screen.getByRole("heading", {
        name: "Registrations",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", {
        name: "Registrations",
      }),
    ).toHaveClass("active");

    expect(
      screen.queryByText("Available Trip Selections"),
    ).not.toBeInTheDocument();
  });
  test("opens the trip selections tab from the URL query parameter", () => {
    renderTripManagement({
      initialEntry: "/trips/1/manage?tab=selections",
    });

    expect(
      screen.getByRole("heading", {
        name: "Available Trip Selections",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", {
        name: "Trip Selections",
      }),
    ).toHaveClass("active");

    expect(
      screen.queryByRole("heading", {
        name: "Registrations",
      }),
    ).not.toBeInTheDocument();
  });
  test("edits and saves the trip name", async () => {
    const user = userEvent.setup();

    const updatedTripResponse = {
      ...trip,
      name: "Cancun Adventure",
    };

    const { store } = renderTripManagement({
      mutationResponse: updatedTripResponse,
    });

    await user.click(
      screen.getByRole("button", {
        name: "Edit Trip",
      }),
    );

    const tripNameInput = screen.getByLabelText("Trip Name");

    await user.clear(tripNameInput);
    await user.type(tripNameInput, "  Cancun Adventure  ");

    const saveButtons = screen.getAllByRole("button", {
      name: "Save",
    });

    await user.click(saveButtons[0]);

    await waitFor(() => {
      const updatedTrip = store
        .getState()
        .trips.items.find((trip) => trip.id === 1);

      expect(updatedTrip.name).toBe("Cancun Adventure");
      expect(updatedTrip.destination).toBe("Cancun, Mexico");
      expect(updatedTrip.id).toBe(1);
    });
  });
  test("does not save an empty trip name", async () => {
    const user = userEvent.setup();
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});

    const { store } = renderTripManagement();

    const tripsBeforeSave = store.getState().trips.items;

    await user.click(
      screen.getByRole("button", {
        name: "Edit Trip",
      }),
    );

    const tripNameInput = screen.getByLabelText("Trip Name");

    await user.clear(tripNameInput);

    const saveButtons = screen.getAllByRole("button", {
      name: "Save",
    });

    await user.click(saveButtons[0]);

    expect(alertSpy).toHaveBeenCalledWith("Trip name is required.");
    expect(store.getState().trips.items).toEqual(tripsBeforeSave);

    alertSpy.mockRestore();
  });
  test("does not save an end date before the start date", async () => {
    const user = userEvent.setup();
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});

    const { store } = renderTripManagement();

    const tripsBeforeSave = store.getState().trips.items;

    await user.click(
      screen.getByRole("button", {
        name: "Edit Trip",
      }),
    );

    const endDateInput = screen.getByLabelText("End Date");

    await user.clear(endDateInput);
    await user.type(endDateInput, "2027-03-01");

    const endDateSection = endDateInput.closest(".trip-details-edit");
    const saveButton = endDateSection.querySelector("button");

    await user.click(saveButton);

    expect(alertSpy).toHaveBeenCalledWith(
      "End date cannot be before the start date.",
    );

    expect(store.getState().trips.items).toEqual(tripsBeforeSave);

    alertSpy.mockRestore();
  });
  test("does not allow registration capacity below existing registrations", async () => {
    const user = userEvent.setup();
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});

    const testRegistrationsByTrip = {
      1: [
        {
          travelerNumber: 1001,
          firstName: "Robert",
          lastName: "Henderson",
        },
        {
          travelerNumber: 1002,
          firstName: "Amanda",
          lastName: "Henderson",
        },
        {
          travelerNumber: 1003,
          firstName: "Snow",
          lastName: "White",
        },
      ],
    };

    const { store } = renderTripManagement({
      testRegistrationsByTrip,
    });

    const tripsBeforeSave = store.getState().trips.items;

    await user.click(
      screen.getByRole("button", {
        name: "Edit Settings",
      }),
    );

    const registrationCapacityInput = screen.getByLabelText(
      "Registration Capacity",
    );

    await user.clear(registrationCapacityInput);
    await user.type(registrationCapacityInput, "2");

    await user.click(
      screen.getByRole("button", {
        name: "Save Settings",
      }),
    );

    expect(alertSpy).toHaveBeenCalledWith(
      "Registration capacity cannot be lower than the 3 existing registrations.",
    );

    expect(store.getState().trips.items).toEqual(tripsBeforeSave);

    alertSpy.mockRestore();
  });
  test("does not allow traveler capacity below existing travelers including guests", async () => {
    const user = userEvent.setup();
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});

    const testRegistrationsByTrip = {
      1: [
        {
          travelerNumber: 1001,
          firstName: "Robert",
          lastName: "Henderson",
          bringingGuest: true,
          guest: {
            firstName: "Amanda",
            lastName: "Henderson",
          },
        },
        {
          travelerNumber: 1002,
          firstName: "Snow",
          lastName: "White",
          bringingGuest: false,
        },
      ],
    };

    const { store } = renderTripManagement({
      testRegistrationsByTrip,
    });

    const tripsBeforeSave = store.getState().trips.items;

    await user.click(
      screen.getByRole("button", {
        name: "Edit Settings",
      }),
    );

    const registrationCapacityInput = screen.getByLabelText(
      "Registration Capacity",
    );

    await user.clear(registrationCapacityInput);
    await user.type(registrationCapacityInput, "2");

    const travelerCapacityInput = screen.getByLabelText("Traveler Capacity");

    await user.clear(travelerCapacityInput);
    await user.type(travelerCapacityInput, "2");

    await user.click(
      screen.getByRole("button", {
        name: "Save Settings",
      }),
    );

    expect(alertSpy).toHaveBeenCalledWith(
      "Traveler capacity cannot be lower than the 3 existing travelers.",
    );

    expect(store.getState().trips.items).toEqual(tripsBeforeSave);

    alertSpy.mockRestore();
  });
  test("saves valid registration settings", async () => {
    const user = userEvent.setup();

    const updatedTripResponse = {
      ...trip,
      registrationCapacity: 75,
      travelerCapacity: 125,
      registrationCloseDate: "2027-02-20",
    };

    const { store } = renderTripManagement({
      mutationResponse: updatedTripResponse,
    });

    await user.click(
      screen.getByRole("button", {
        name: "Edit Settings",
      }),
    );

    const registrationCapacityInput = screen.getByLabelText(
      "Registration Capacity",
    );
    const travelerCapacityInput = screen.getByLabelText("Traveler Capacity");
    const closeDateInput = screen.getByLabelText("Registration Close Date");

    await user.clear(registrationCapacityInput);
    await user.type(registrationCapacityInput, "75");

    await user.clear(travelerCapacityInput);
    await user.type(travelerCapacityInput, "125");

    await user.clear(closeDateInput);
    await user.type(closeDateInput, "2027-02-20");

    await user.click(
      screen.getByRole("button", {
        name: "Save Settings",
      }),
    );

    await waitFor(() => {
      const updatedTrip = store
        .getState()
        .trips.items.find((trip) => trip.id === 1);

      expect(updatedTrip.registrationCapacity).toBe(75);
      expect(updatedTrip.travelerCapacity).toBe(125);
      expect(updatedTrip.registrationCloseDate).toBe("2027-02-20");
    });

    expect(
      screen.getByRole("heading", {
        name: "Registration Summary",
      }),
    ).toBeInTheDocument();
  });
  test("pauses registrations", async () => {
    const user = userEvent.setup();

    const pausedTripResponse = {
      ...trip,
      registrationsPaused: true,
    };

    const { store } = renderTripManagement({
      mutationResponse: pausedTripResponse,
    });

    await user.click(
      screen.getByRole("button", {
        name: "Edit Settings",
      }),
    );

    await user.click(
      screen.getByRole("button", {
        name: "Pause Registrations",
      }),
    );

    await waitFor(() => {
      const updatedTrip = store
        .getState()
        .trips.items.find((trip) => trip.id === 1);

      expect(updatedTrip.registrationsPaused).toBe(true);
      expect(updatedTrip.name).toBe("Cancun Incentive Trip");
    });
  });

  test("resumes paused registrations", async () => {
    const user = userEvent.setup();

    const pausedTrip = {
      ...trip,
      registrationsPaused: true,
    };

    const resumedTripResponse = {
      ...trip,
      registrationsPaused: false,
    };

    const { store } = renderTripManagement({
      testTrips: [pausedTrip],
      mutationResponse: resumedTripResponse,
    });

    await user.click(
      screen.getByRole("button", {
        name: "Edit Settings",
      }),
    );

    await user.click(
      screen.getByRole("button", {
        name: "Resume Registrations",
      }),
    );

    await waitFor(() => {
      const updatedTrip = store
        .getState()
        .trips.items.find((trip) => trip.id === 1);

      expect(updatedTrip.registrationsPaused).toBe(false);
    });
  });
  test("requires selection details before adding a trip selection", async () => {
    const user = userEvent.setup();
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});

    renderTripManagement({
      initialEntry: "/trips/1/manage?tab=selections",
    });

    await user.click(
      screen.getByRole("button", {
        name: "Add Selection",
      }),
    );

    expect(alertSpy).toHaveBeenCalledWith(
      "Selection type, name, session date, and session time are required.",
    );

    alertSpy.mockRestore();
  });
  test("adds a new trip selection with its first session", async () => {
    const user = userEvent.setup();

    renderTripManagement({
      initialEntry: "/trips/1/manage?tab=selections",
    });

    const typeInput = screen.getByPlaceholderText("Selection type");
    const nameInput = screen.getByPlaceholderText("Selection name");
    const capacityInput = screen.getByPlaceholderText("Max capacity");

    const dateInput = document.querySelector(
      '.add-selection-form input[type="date"]',
    );
    const timeInput = document.querySelector(
      '.add-selection-form input[type="time"]',
    );

    await user.type(typeInput, "Excursion");
    await user.type(nameInput, "Pirate Ship Adventure");
    await user.type(dateInput, "2027-03-11");
    await user.type(timeInput, "14:30");
    await user.type(capacityInput, "20");

    await user.click(
      screen.getByRole("button", {
        name: "Add Selection",
      }),
    );

    expect(
      await screen.findByText("Pirate Ship Adventure"),
    ).toBeInTheDocument();

    expect(typeInput).toHaveValue("");
    expect(nameInput).toHaveValue("");
    expect(dateInput).toHaveValue("");
    expect(timeInput).toHaveValue("");
    expect(capacityInput).toHaveValue(null);
  });
  test("does not delete a session that already has registrations", async () => {
    const user = userEvent.setup();
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});
    const confirmSpy = vi
      .spyOn(window, "confirm")
      .mockImplementation(() => true);

    const testRegistrationsByTrip = {
      1: [
        {
          travelerNumber: 1047,
          firstName: "Robert",
          lastName: "Henderson",
          activities: [
            {
              id: 1,
              type: "Excursion",
              name: "Catamaran & Snorkeling",
              sessionId: 101,
            },
          ],
        },
      ],
    };

    renderTripManagement({
      testRegistrationsByTrip,
      testActivities: activitiesWithReservations(1),
      initialEntry: "/trips/1/manage?tab=selections",
    });

    const deleteButtons = screen.getAllByRole("button", {
      name: "Delete Session",
    });

    await user.click(deleteButtons[0]);

    expect(alertSpy).toHaveBeenCalledWith(
      "This session cannot be deleted because 1 people are already registered for it.",
    );

    expect(confirmSpy).not.toHaveBeenCalled();

    alertSpy.mockRestore();
    confirmSpy.mockRestore();
  });
  test("keeps a session when deletion is canceled", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi
      .spyOn(window, "confirm")
      .mockImplementation(() => false);

    renderTripManagement({
      initialEntry: "/trips/1/manage?tab=selections",
    });

    const deleteButtons = screen.getAllByRole("button", {
      name: "Delete Session",
    });

    await user.click(deleteButtons[0]);

    expect(confirmSpy).toHaveBeenCalledWith(
      "Are you sure you want to permanently delete this session?",
    );

    expect(screen.getByText("2027-03-09 — 10:00")).toBeInTheDocument();

    confirmSpy.mockRestore();
  });
  test("deletes an unregistered session when deletion is confirmed", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi
      .spyOn(window, "confirm")
      .mockImplementation(() => true);

    renderTripManagement({
      initialEntry: "/trips/1/manage?tab=selections",
    });

    const deleteButtons = screen.getAllByRole("button", {
      name: "Delete Session",
    });

    await user.click(deleteButtons[0]);

    expect(confirmSpy).toHaveBeenCalledWith(
      "Are you sure you want to permanently delete this session?",
    );

    await waitFor(() => {
      expect(screen.queryByText("2027-03-09 — 10:00")).not.toBeInTheDocument();
    });

    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/activities\/.+\/sessions\/.+$/),
      expect.objectContaining({
        method: "DELETE",
      }),
    );

    expect(screen.getByText("2027-03-09 — 14:00")).toBeInTheDocument();

    confirmSpy.mockRestore();
  });
  test("does not lower session capacity below existing registrations", async () => {
    const user = userEvent.setup();
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});

    const testRegistrationsByTrip = {
      1: [
        {
          travelerNumber: 1047,
          firstName: "Robert",
          activities: [
            {
              id: 1,
              type: "Excursion",
              name: "Catamaran & Snorkeling",
              sessionId: 101,
            },
          ],
        },
        {
          travelerNumber: 1048,
          firstName: "Amanda",
          activities: [
            {
              id: 1,
              type: "Excursion",
              name: "Catamaran & Snorkeling",
              sessionId: 101,
            },
          ],
        },
      ],
    };

    renderTripManagement({
      testRegistrationsByTrip,
      testActivities: activitiesWithReservations(2),
      initialEntry: "/trips/1/manage?tab=selections",
    });

    const editSessionButtons = screen.getAllByRole("button", {
      name: "Edit Session",
    });

    await user.click(editSessionButtons[0]);

    const capacityInputs = screen.getAllByPlaceholderText("Max capacity");
    const capacityInput = capacityInputs[0];

    await user.clear(capacityInput);
    await user.type(capacityInput, "1");

    await user.click(
      screen.getByRole("button", {
        name: "Save",
      }),
    );

    expect(alertSpy).toHaveBeenCalledWith(
      "Capacity cannot be lower than the 2 people already registered.",
    );

    expect(capacityInput).toBeInTheDocument();

    alertSpy.mockRestore();
  });
  test("saves valid changes to a session", async () => {
    const user = userEvent.setup();

    renderTripManagement({
      initialEntry: "/trips/1/manage?tab=selections",
    });

    const editSessionButtons = screen.getAllByRole("button", {
      name: "Edit Session",
    });

    await user.click(editSessionButtons[0]);

    const capacityInputs = screen.getAllByPlaceholderText("Max capacity");
    const capacityInput = capacityInputs[0];

    await user.clear(capacityInput);
    await user.type(capacityInput, "30");

    await user.click(
      screen.getByRole("button", {
        name: "Save",
      }),
    );

    const capacityDisplays = screen.getAllByText("Capacity:");

    expect(capacityDisplays[0].parentElement).toHaveTextContent("Capacity: 30");

    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/activities\/.+\/sessions\/.+$/),
      expect.objectContaining({
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: expect.any(String),
      }),
    );

    expect(
      screen.queryByRole("button", {
        name: "Save",
      }),
    ).not.toBeInTheDocument();
  });
  test("deactivates an active session and persists the status", async () => {
    const user = userEvent.setup();
    const testActivities = activitiesWithReservations(0);
    const activity = testActivities[0];
    const session = activity.sessions[0];

    session.active = true;

    const { store } = renderTripManagement({
      testActivities,
      initialEntry: "/trips/1/manage?tab=selections",
    });

    const card = screen.getByText(activity.name).closest(".selection-card");

    await user.click(within(card).getByRole("button", { name: "Deactivate" }));

    expect(
      await within(card).findByRole("button", { name: "Activate" }),
    ).toBeEnabled();

    expect(within(card).getByText("Status:").parentElement).toHaveTextContent(
      "Status: Inactive",
    );

    expect(fetch).toHaveBeenCalledWith(
      `http://localhost:8080/api/trips/1/activities/${activity.id}/sessions/${session.id}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: session.id,
          date: session.date,
          time: session.time,
          maxCapacity: session.maxCapacity,
          active: false,
        }),
      },
    );

    expect(store.getState().activities.byTrip[1][0].sessions[0].active).toBe(
      false,
    );
  });

  test("activates an inactive session and persists the status", async () => {
    const user = userEvent.setup();
    const testActivities = activitiesWithReservations(0);
    const activity = testActivities[0];
    const session = activity.sessions[0];

    session.active = false;

    const { store } = renderTripManagement({
      testActivities,
      initialEntry: "/trips/1/manage?tab=selections",
    });

    const card = screen.getByText(activity.name).closest(".selection-card");

    await user.click(within(card).getByRole("button", { name: "Activate" }));

    expect(
      await within(card).findByRole("button", { name: "Deactivate" }),
    ).toBeEnabled();

    expect(within(card).getByText("Status:").parentElement).toHaveTextContent(
      "Status: Active",
    );

    expect(fetch).toHaveBeenCalledWith(
      `http://localhost:8080/api/trips/1/activities/${activity.id}/sessions/${session.id}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: session.id,
          date: session.date,
          time: session.time,
          maxCapacity: session.maxCapacity,
          active: true,
        }),
      },
    );

    expect(store.getState().activities.byTrip[1][0].sessions[0].active).toBe(
      true,
    );
  });

  test("preserves session details and reservations when toggling active status", async () => {
    const user = userEvent.setup();
    const testActivities = activitiesWithReservations(3);
    const activity = testActivities[0];
    const session = activity.sessions[0];

    session.active = true;

    const originalActivities = structuredClone(testActivities);

    const { store } = renderTripManagement({
      testActivities,
      initialEntry: "/trips/1/manage?tab=selections",
    });

    const card = screen.getByText(activity.name).closest(".selection-card");

    await user.click(within(card).getByRole("button", { name: "Deactivate" }));

    await waitFor(() => {
      expect(
        within(card).getByRole("button", { name: "Activate" }),
      ).toBeEnabled();
    });

    originalActivities[0].sessions[0].active = false;

    expect(store.getState().activities.byTrip[1]).toEqual(originalActivities);

    expect(
      within(card).getByText("Registered:").parentElement,
    ).toHaveTextContent("Registered: 3");

    expect(
      within(card).getByText("Remaining:").parentElement,
    ).toHaveTextContent(`Remaining: ${session.maxCapacity - 3}`);
  });

  test("preserves the original status when the toggle request fails", async () => {
    const user = userEvent.setup();
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});

    try {
      const testActivities = activitiesWithReservations(0);
      const activity = testActivities[0];

      activity.sessions[0].active = true;

      const { store } = renderTripManagement({
        testActivities,
        sessionUpdateStatus: 500,
        initialEntry: "/trips/1/manage?tab=selections",
      });

      const card = screen.getByText(activity.name).closest(".selection-card");

      await user.click(
        within(card).getByRole("button", { name: "Deactivate" }),
      );

      await waitFor(() => {
        expect(alertSpy).toHaveBeenCalledWith(
          "Failed to update session status (HTTP 500).",
        );

        expect(
          within(card).getByRole("button", { name: "Deactivate" }),
        ).toBeEnabled();
      });

      expect(within(card).getByText("Status:").parentElement).toHaveTextContent(
        "Status: Active",
      );

      expect(store.getState().activities.byTrip[1]).toEqual(testActivities);
    } finally {
      alertSpy.mockRestore();
    }
  });

  test("prevents duplicate toggle requests while saving", async () => {
    const user = userEvent.setup();
    const testActivities = activitiesWithReservations(0);
    const activity = testActivities[0];

    activity.sessions[0].active = true;

    let completeRequest;

    const sessionUpdateGate = new Promise((resolve) => {
      completeRequest = resolve;
    });

    renderTripManagement({
      testActivities,
      sessionUpdateGate,
      initialEntry: "/trips/1/manage?tab=selections",
    });

    const card = screen.getByText(activity.name).closest(".selection-card");

    await user.click(within(card).getByRole("button", { name: "Deactivate" }));

    const savingButton = within(card).getByRole("button", {
      name: "Saving...",
    });

    expect(savingButton).toBeDisabled();

    expect(within(card).getByText("Status:").parentElement).toHaveTextContent(
      "Status: Active",
    );

    await user.click(savingButton);

    const putRequests = fetch.mock.calls.filter(
      ([, options]) => options?.method === "PUT",
    );

    expect(putRequests).toHaveLength(1);

    completeRequest();

    await waitFor(() => {
      expect(
        within(card).getByRole("button", { name: "Activate" }),
      ).toBeEnabled();
    });
  });

  test("retains the persisted status when returning to trip selections", async () => {
    const user = userEvent.setup();
    const testActivities = activitiesWithReservations(0);
    const activity = testActivities[0];

    activity.sessions[0].active = true;

    renderTripManagement({
      testActivities,
      initialEntry: "/trips/1/manage?tab=selections",
    });

    const card = screen.getByText(activity.name).closest(".selection-card");

    await user.click(within(card).getByRole("button", { name: "Deactivate" }));

    await waitFor(() => {
      expect(
        within(card).getByRole("button", { name: "Activate" }),
      ).toBeEnabled();
    });

    await user.click(screen.getByRole("button", { name: "Registrations" }));

    expect(screen.queryByText(activity.name)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Trip Selections" }));

    const reopenedCard = screen
      .getByText(activity.name)
      .closest(".selection-card");

    expect(
      within(reopenedCard).getByText("Status:").parentElement,
    ).toHaveTextContent("Status: Inactive");

    expect(
      within(reopenedCard).getByRole("button", { name: "Activate" }),
    ).toBeEnabled();
  });

  test("requires a date and time when adding a session", async () => {
    const user = userEvent.setup();
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});

    renderTripManagement({
      initialEntry: "/trips/1/manage?tab=selections",
    });

    const addSessionButtons = screen.getAllByRole("button", {
      name: "Add Session",
    });

    await user.click(addSessionButtons[0]);

    const visibleAddSessionButtons = screen.getAllByRole("button", {
      name: "Add Session",
    });

    await user.click(visibleAddSessionButtons[1]);

    expect(alertSpy).toHaveBeenCalledWith(
      "Session date and time are required.",
    );

    alertSpy.mockRestore();
  });
  test("adds a new session to an existing selection", async () => {
    const user = userEvent.setup();

    renderTripManagement({
      initialEntry: "/trips/1/manage?tab=selections",
    });

    const addSessionButtons = screen.getAllByRole("button", {
      name: "Add Session",
    });

    await user.click(addSessionButtons[0]);

    const dateInput = document.querySelector(
      '.add-session-form input[type="date"]',
    );
    const timeInput = document.querySelector(
      '.add-session-form input[type="time"]',
    );

    const capacityInputs = screen.getAllByPlaceholderText("Max capacity");
    const capacityInput = capacityInputs[0];

    await user.type(dateInput, "2027-03-10");
    await user.type(timeInput, "16:30");
    await user.type(capacityInput, "35");

    const updatedAddSessionButtons = screen.getAllByRole("button", {
      name: "Add Session",
    });

    await user.click(updatedAddSessionButtons[1]);

    expect(
      screen.getByRole("option", {
        name: "2027-03-10 — 16:30",
      }),
    ).toBeInTheDocument();

    const capacityDisplays = screen.getAllByText("Capacity:");

    expect(capacityDisplays[0].parentElement).toHaveTextContent("Capacity: 35");
  });
  test("does not add a session with capacity below one", async () => {
    const user = userEvent.setup();
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});

    renderTripManagement({
      initialEntry: "/trips/1/manage?tab=selections",
    });

    const addSessionButtons = screen.getAllByRole("button", {
      name: "Add Session",
    });

    await user.click(addSessionButtons[0]);

    const dateInput = document.querySelector(
      '.add-session-form input[type="date"]',
    );
    const timeInput = document.querySelector(
      '.add-session-form input[type="time"]',
    );

    const capacityInputs = screen.getAllByPlaceholderText("Max capacity");
    const capacityInput = capacityInputs[0];

    await user.type(dateInput, "2027-03-10");
    await user.type(timeInput, "16:30");
    await user.type(capacityInput, "0");

    const updatedAddSessionButtons = screen.getAllByRole("button", {
      name: "Add Session",
    });

    await user.click(updatedAddSessionButtons[1]);

    expect(alertSpy).toHaveBeenCalledWith("Max capacity must be at least 1.");

    expect(
      screen.queryByRole("option", {
        name: "2027-03-10 — 16:30",
      }),
    ).not.toBeInTheDocument();

    alertSpy.mockRestore();
  });
  test("edits an existing trip selection", async () => {
    const user = userEvent.setup();

    renderTripManagement({
      initialEntry: "/trips/1/manage?tab=selections",
    });

    const editExcursionButtons = screen.getAllByRole("button", {
      name: "Edit Excursion",
    });

    await user.click(editExcursionButtons[0]);

    const nameInput = screen.getByDisplayValue("Catamaran & Snorkeling");

    await user.clear(nameInput);
    await user.type(nameInput, "Catamaran Adventure");

    await user.click(
      screen.getByRole("button", {
        name: "Save",
      }),
    );

    expect(screen.getByText("Catamaran Adventure")).toBeInTheDocument();

    expect(
      screen.queryByText("Catamaran & Snorkeling"),
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole("option", {
        name: "2027-03-09 — 10:00",
      }),
    ).toBeInTheDocument();
  });
  test("cancels changes to an existing trip selection", async () => {
    const user = userEvent.setup();

    renderTripManagement({
      initialEntry: "/trips/1/manage?tab=selections",
    });

    const selectionName = screen.getByText("Catamaran & Snorkeling");
    const selectionCard = selectionName.closest(".selection-card");

    await user.click(
      within(selectionCard).getByRole("button", {
        name: "Edit Excursion",
      }),
    );

    const nameInput = within(selectionCard).getByDisplayValue(
      "Catamaran & Snorkeling",
    );

    await user.clear(nameInput);
    await user.type(nameInput, "Definitely Not A Catamaran");

    await user.click(
      within(selectionCard).getByRole("button", {
        name: "Cancel",
      }),
    );

    expect(
      within(selectionCard).getByText("Catamaran & Snorkeling"),
    ).toBeInTheDocument();

    expect(
      within(selectionCard).queryByText("Definitely Not A Catamaran"),
    ).not.toBeInTheDocument();
  });
  test("does not save a trip selection with a blank name", async () => {
    const user = userEvent.setup();
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});

    renderTripManagement({
      initialEntry: "/trips/1/manage?tab=selections",
    });

    const selectionName = screen.getByText("Catamaran & Snorkeling");
    const selectionCard = selectionName.closest(".selection-card");

    await user.click(
      within(selectionCard).getByRole("button", {
        name: "Edit Excursion",
      }),
    );

    const nameInput = within(selectionCard).getByDisplayValue(
      "Catamaran & Snorkeling",
    );

    await user.clear(nameInput);

    await user.click(
      within(selectionCard).getByRole("button", {
        name: "Save",
      }),
    );

    expect(alertSpy).toHaveBeenCalledWith(
      "Selection type and name are required.",
    );

    expect(within(selectionCard).getByDisplayValue("")).toBeInTheDocument();

    alertSpy.mockRestore();
  });

  test("displays reserved seats including guest-only reservations", async () => {
    const testActivities = activitiesWithReservations(1);

    const activity = testActivities[0];
    const session = activity.sessions[0];

    renderTripManagement({
      testActivities,
      testRegistrationsByTrip: {
        1: [
          {
            travelerNumber: 1047,
            firstName: "Robert",
            bringingGuest: true,
            activities: [],
            guest: {
              firstName: "Amanda",
              activities: [
                {
                  activityId: activity.id,
                  sessionId: session.id,
                },
              ],
            },
          },
        ],
      },
      initialEntry: "/trips/1/manage?tab=selections",
    });

    const card = screen.getByText(activity.name).closest(".selection-card");

    await waitFor(() => {
      expect(
        within(card).getByText("Registered:").parentElement,
      ).toHaveTextContent("Registered: 1");

      expect(
        within(card).getByText("Remaining:").parentElement,
      ).toHaveTextContent(`Remaining: ${session.maxCapacity - 1}`);
    });
  });

  test("counts both traveler and guest and displays FULL when capacity is reached", async () => {
    const testActivities = activitiesWithReservations(2);

    const activity = testActivities[0];
    const session = activity.sessions[0];

    session.maxCapacity = 2;

    const reservation = {
      activityId: activity.id,
      sessionId: session.id,
    };

    renderTripManagement({
      testActivities,
      testRegistrationsByTrip: {
        1: [
          {
            travelerNumber: 1047,
            firstName: "Robert",
            bringingGuest: true,
            activities: [reservation],
            guest: {
              firstName: "Amanda",
              activities: [reservation],
            },
          },
        ],
      },
      initialEntry: "/trips/1/manage?tab=selections",
    });

    const card = screen.getByText(activity.name).closest(".selection-card");

    await waitFor(() => {
      expect(
        within(card).getByText("Registered:").parentElement,
      ).toHaveTextContent("Registered: 2");

      expect(
        within(card).getByText("Remaining:").parentElement,
      ).toHaveTextContent("Remaining: 0");

      expect(within(card).getByText("FULL")).toBeInTheDocument();
    });
  });

  test("keeps reservation counts separate for activities sharing a session ID", async () => {
    const testActivities = [
      {
        id: "activity-one",
        type: "Excursion",
        name: "Catamaran Adventure",
        sessions: [
          {
            id: 1,
            date: "2027-03-09",
            time: "10:00",
            maxCapacity: 10,
            reservedCount: 3,
            active: true,
          },
        ],
      },
      {
        id: "activity-two",
        type: "Excursion",
        name: "Pirate Adventure",
        sessions: [
          {
            id: 1,
            date: "2027-03-09",
            time: "14:00",
            maxCapacity: 10,
            reservedCount: 7,
            active: true,
          },
        ],
      },
    ];

    renderTripManagement({
      testActivities,
      initialEntry: "/trips/1/manage?tab=selections",
    });

    const firstCard = screen
      .getByText("Catamaran Adventure")
      .closest(".selection-card");

    const secondCard = screen
      .getByText("Pirate Adventure")
      .closest(".selection-card");

    await waitFor(() => {
      expect(
        within(firstCard).getByText("Registered:").parentElement,
      ).toHaveTextContent("Registered: 3");

      expect(
        within(firstCard).getByText("Remaining:").parentElement,
      ).toHaveTextContent("Remaining: 7");

      expect(
        within(secondCard).getByText("Registered:").parentElement,
      ).toHaveTextContent("Registered: 7");

      expect(
        within(secondCard).getByText("Remaining:").parentElement,
      ).toHaveTextContent("Remaining: 3");
    });
  });

  test("prevents deletion of a session occupied only by a guest", async () => {
    const user = userEvent.setup();

    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});

    const confirmSpy = vi
      .spyOn(window, "confirm")
      .mockImplementation(() => true);

    try {
      const testActivities = activitiesWithReservations(1);
      const activity = testActivities[0];

      renderTripManagement({
        testActivities,
        testRegistrationsByTrip: {
          1: [
            {
              travelerNumber: 1047,
              firstName: "Robert",
              bringingGuest: true,
              activities: [],
              guest: {
                firstName: "Amanda",
                activities: [
                  {
                    activityId: activity.id,
                    sessionId: 101,
                  },
                ],
              },
            },
          ],
        },
        initialEntry: "/trips/1/manage?tab=selections",
      });

      const card = screen.getByText(activity.name).closest(".selection-card");

      await user.click(
        within(card).getByRole("button", {
          name: "Delete Session",
        }),
      );

      expect(alertSpy).toHaveBeenCalledWith(
        "This session cannot be deleted because 1 people are already registered for it.",
      );

      expect(confirmSpy).not.toHaveBeenCalled();

      expect(fetch).not.toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          method: "DELETE",
        }),
      );
    } finally {
      alertSpy.mockRestore();
      confirmSpy.mockRestore();
    }
  });

  test("prevents reducing session capacity below combined traveler and guest reservations", async () => {
    const user = userEvent.setup();

    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});

    try {
      const testActivities = activitiesWithReservations(2);
      const activity = testActivities[0];

      const reservation = {
        activityId: activity.id,
        sessionId: 101,
      };

      renderTripManagement({
        testActivities,
        testRegistrationsByTrip: {
          1: [
            {
              travelerNumber: 1047,
              firstName: "Robert",
              bringingGuest: true,
              activities: [reservation],
              guest: {
                firstName: "Amanda",
                activities: [reservation],
              },
            },
          ],
        },
        initialEntry: "/trips/1/manage?tab=selections",
      });

      const card = screen.getByText(activity.name).closest(".selection-card");

      await user.click(
        within(card).getByRole("button", {
          name: "Edit Session",
        }),
      );

      const capacityInput = within(card).getByPlaceholderText("Max capacity");

      await user.clear(capacityInput);
      await user.type(capacityInput, "1");

      await user.click(
        within(card).getByRole("button", {
          name: "Save",
        }),
      );

      expect(alertSpy).toHaveBeenCalledWith(
        "Capacity cannot be lower than the 2 people already registered.",
      );

      expect(capacityInput).toBeInTheDocument();

      expect(fetch).not.toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          method: "PUT",
        }),
      );
    } finally {
      alertSpy.mockRestore();
    }
  });

  test("only displays Delete Excursion for activities without sessions", () => {
    renderTripManagement({
      testActivities: createDeletionTestActivities(),
      initialEntry: "/trips/1/manage?tab=selections",
    });

    const emptyCard = getActivityCard("Island Sightseeing Tour");
    const occupiedCard = getActivityCard("Catamaran Adventure");
    const inactiveCard = getActivityCard("Pirate Adventure");

    expect(
      within(emptyCard).getByText("No sessions available."),
    ).toBeInTheDocument();

    expect(
      within(emptyCard).getByRole("button", {
        name: "Delete Excursion",
      }),
    ).toBeEnabled();

    expect(
      within(emptyCard).getByRole("button", {
        name: "Add Session",
      }),
    ).toBeEnabled();

    expect(
      within(occupiedCard).queryByRole("button", {
        name: "Delete Excursion",
      }),
    ).not.toBeInTheDocument();

    expect(
      within(inactiveCard).queryByRole("button", {
        name: "Delete Excursion",
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.getAllByRole("button", {
        name: "Delete Excursion",
      }),
    ).toHaveLength(1);
  });

  test("retains an excursion after deleting its last session", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);

    try {
      const testActivities = createDeletionTestActivities();

      const { store } = renderTripManagement({
        testActivities,
        initialEntry: "/trips/1/manage?tab=selections",
      });

      const card = getActivityCard("Pirate Adventure");

      await user.click(
        within(card).getByRole("button", {
          name: "Delete Session",
        }),
      );

      expect(
        await within(card).findByRole("button", {
          name: "Delete Excursion",
        }),
      ).toBeEnabled();

      expect(within(card).getByText("Pirate Adventure")).toBeInTheDocument();

      expect(
        within(card).getByText("No sessions available."),
      ).toBeInTheDocument();

      expect(
        within(card).getByRole("button", {
          name: "Add Session",
        }),
      ).toBeEnabled();

      expect(
        store
          .getState()
          .activities.byTrip[1].find(
            (activity) => activity.id === "inactive-activity",
          ).sessions,
      ).toEqual([]);

      expect(store.getState().activities.byTrip[1]).toHaveLength(3);

      expect(fetch).toHaveBeenCalledWith(
        "http://localhost:8080/api/trips/1/activities/inactive-activity/sessions/102",
        { method: "DELETE" },
      );

      expect(fetch).not.toHaveBeenCalledWith(
        "http://localhost:8080/api/trips/1/activities/inactive-activity",
        { method: "DELETE" },
      );
    } finally {
      confirmSpy.mockRestore();
    }
  });

  test("hides Delete Excursion after adding a replacement session", async () => {
    const user = userEvent.setup();

    const { store } = renderTripManagement({
      testActivities: createDeletionTestActivities(),
      initialEntry: "/trips/1/manage?tab=selections",
    });

    const card = getActivityCard("Island Sightseeing Tour");

    await user.click(
      within(card).getByRole("button", {
        name: "Add Session",
      }),
    );

    const form = card.querySelector(".add-session-form");

    await user.type(form.querySelector('input[type="date"]'), "2027-03-11");

    await user.type(form.querySelector('input[type="time"]'), "15:30");

    await user.type(within(form).getByPlaceholderText("Max capacity"), "25");

    await user.click(
      within(form).getByRole("button", {
        name: "Add Session",
      }),
    );

    await waitFor(() => {
      expect(
        within(card).queryByRole("button", {
          name: "Delete Excursion",
        }),
      ).not.toBeInTheDocument();

      expect(
        within(card).getByRole("button", {
          name: "Delete Session",
        }),
      ).toBeInTheDocument();
    });

    const activity = store
      .getState()
      .activities.byTrip[1].find((item) => item.id === "empty-activity");

    expect(activity.sessions).toHaveLength(1);

    expect(activity.sessions[0]).toMatchObject({
      id: 201,
      date: "2027-03-11",
      time: "15:30",
      maxCapacity: 25,
      reservedCount: 0,
      active: true,
    });
  });

  test("does not delete an excursion when confirmation is canceled", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);

    try {
      const testActivities = createDeletionTestActivities();

      const { store } = renderTripManagement({
        testActivities,
        initialEntry: "/trips/1/manage?tab=selections",
      });

      const card = getActivityCard("Island Sightseeing Tour");

      await user.click(
        within(card).getByRole("button", {
          name: "Delete Excursion",
        }),
      );

      expect(confirmSpy).toHaveBeenCalledWith(
        'Are you sure you want to permanently delete "Island Sightseeing Tour"?',
      );

      expect(fetch).not.toHaveBeenCalledWith(activityDeleteUrl, {
        method: "DELETE",
      });

      expect(card).toBeInTheDocument();

      expect(
        within(card).getByRole("button", {
          name: "Delete Excursion",
        }),
      ).toBeEnabled();

      expect(store.getState().activities.byTrip[1]).toEqual(testActivities);
    } finally {
      confirmSpy.mockRestore();
    }
  });

  test("deletes an empty excursion and preserves unrelated activities", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);

    try {
      const testActivities = createDeletionTestActivities();

      const { store } = renderTripManagement({
        testActivities,
        initialEntry: "/trips/1/manage?tab=selections",
      });

      const card = getActivityCard("Island Sightseeing Tour");

      await user.click(
        within(card).getByRole("button", {
          name: "Delete Excursion",
        }),
      );

      await waitFor(() => {
        expect(
          screen.queryByText("Island Sightseeing Tour"),
        ).not.toBeInTheDocument();
      });

      expect(confirmSpy).toHaveBeenCalledWith(
        'Are you sure you want to permanently delete "Island Sightseeing Tour"?',
      );

      expect(fetch).toHaveBeenCalledWith(activityDeleteUrl, {
        method: "DELETE",
      });

      const deleteRequestIndex = fetch.mock.calls.findIndex(
        ([url, options]) =>
          url === activityDeleteUrl && options?.method === "DELETE",
      );

      expect(deleteRequestIndex).toBeGreaterThanOrEqual(0);

      const subsequentRequests = fetch.mock.calls.slice(deleteRequestIndex + 1);

      expect(
        subsequentRequests.some(
          ([url, options]) =>
            url === "http://localhost:8080/api/trips/1/activities" &&
            !options?.method,
        ),
      ).toBe(true);

      expect(store.getState().activities.byTrip[1]).toEqual(
        testActivities.slice(1),
      );

      expect(screen.getByText("Catamaran Adventure")).toBeInTheDocument();

      expect(screen.getByText("Pirate Adventure")).toBeInTheDocument();

      expect(
        within(getActivityCard("Catamaran Adventure")).getByText("Registered:")
          .parentElement,
      ).toHaveTextContent("Registered: 3");

      await user.click(
        screen.getByRole("button", {
          name: "Registrations",
        }),
      );

      await user.click(
        screen.getByRole("button", {
          name: "Trip Selections",
        }),
      );

      expect(
        screen.queryByText("Island Sightseeing Tour"),
      ).not.toBeInTheDocument();
    } finally {
      confirmSpy.mockRestore();
    }
  });

  test.each([
    [404, "This excursion could not be found."],
    [
      409,
      "This excursion cannot be deleted because it still has sessions or traveler or guest reservations.",
    ],
    [500, "Failed to delete excursion (HTTP 500)."],
  ])(
    "preserves the excursion when deletion returns HTTP %i",
    async (activityDeleteStatus, expectedMessage) => {
      const user = userEvent.setup();

      const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);

      const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});

      try {
        const testActivities = createDeletionTestActivities();

        const { store } = renderTripManagement({
          testActivities,
          activityDeleteStatus,
          initialEntry: "/trips/1/manage?tab=selections",
        });

        const card = getActivityCard("Island Sightseeing Tour");

        await user.click(
          within(card).getByRole("button", {
            name: "Delete Excursion",
          }),
        );

        await waitFor(() => {
          expect(alertSpy).toHaveBeenCalledWith(expectedMessage);

          expect(
            within(card).getByRole("button", {
              name: "Delete Excursion",
            }),
          ).toBeEnabled();
        });

        expect(fetch).toHaveBeenCalledWith(activityDeleteUrl, {
          method: "DELETE",
        });

        expect(card).toBeInTheDocument();

        expect(
          within(card).getByRole("button", {
            name: "Add Session",
          }),
        ).toBeEnabled();

        expect(store.getState().activities.byTrip[1]).toEqual(testActivities);
      } finally {
        confirmSpy.mockRestore();
        alertSpy.mockRestore();
      }
    },
  );

  test("prevents duplicate excursion deletion requests while deleting", async () => {
    const user = userEvent.setup();

    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);

    let completeRequest;

    const activityDeleteGate = new Promise((resolve) => {
      completeRequest = resolve;
    });

    try {
      renderTripManagement({
        testActivities: createDeletionTestActivities(),
        activityDeleteGate,
        initialEntry: "/trips/1/manage?tab=selections",
      });

      const card = getActivityCard("Island Sightseeing Tour");

      await user.click(
        within(card).getByRole("button", {
          name: "Delete Excursion",
        }),
      );

      const deletingButton = within(card).getByRole("button", {
        name: "Deleting...",
      });

      expect(deletingButton).toBeDisabled();

      expect(
        within(card).getByRole("button", {
          name: "Add Session",
        }),
      ).toBeDisabled();

      expect(card).toBeInTheDocument();

      await user.click(deletingButton);

      const deleteRequests = fetch.mock.calls.filter(
        ([url, options]) =>
          url === activityDeleteUrl && options?.method === "DELETE",
      );

      expect(deleteRequests).toHaveLength(1);
      expect(confirmSpy).toHaveBeenCalledTimes(1);

      completeRequest();

      await waitFor(() => {
        expect(
          screen.queryByText("Island Sightseeing Tour"),
        ).not.toBeInTheDocument();
      });
    } finally {
      completeRequest();
      confirmSpy.mockRestore();
    }
  });

  test("disables excursion deletion while the Add Session form is open", async () => {
    const user = userEvent.setup();

    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);

    try {
      renderTripManagement({
        testActivities: createDeletionTestActivities(),
        initialEntry: "/trips/1/manage?tab=selections",
      });

      const card = getActivityCard("Island Sightseeing Tour");

      const deleteButton = within(card).getByRole("button", {
        name: "Delete Excursion",
      });

      expect(deleteButton).toBeEnabled();

      await user.click(
        within(card).getByRole("button", {
          name: "Add Session",
        }),
      );

      expect(deleteButton).toBeDisabled();

      await user.click(deleteButton);

      expect(confirmSpy).not.toHaveBeenCalled();

      expect(fetch).not.toHaveBeenCalledWith(activityDeleteUrl, {
        method: "DELETE",
      });

      const form = card.querySelector(".add-session-form");

      await user.click(
        within(form).getByRole("button", {
          name: "Cancel",
        }),
      );

      expect(deleteButton).toBeEnabled();
    } finally {
      confirmSpy.mockRestore();
    }
  });
});
