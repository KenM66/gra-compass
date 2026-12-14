// @vitest-environment jsdom
// @vitest-environment jsdom
import {
  fireEvent,
  render,
  screen,
  within,
  waitFor,
  act,
  cleanup,
} from "@testing-library/react";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ExcursionListReport from "../../pages/ExcursionListReport";
import registrationsReducer from "../../store/registrationsSlice";
import activitiesReducer from "../../store/activitiesSlice";

const registrations = [
  {
    travelerNumber: 1047,
    firstName: "Robert",
    preferredName: "Rob",
    lastName: "Henderson",
    role: "Attendee",
    bringingGuest: true,
    activities: [
      {
        activityId: "2",
        sessionId: 201,
      },
      {
        activityId: "1",
        sessionId: 101,
      },
      {
        activityId: "99",
        sessionId: 999,
      },
    ],
    guest: {
      firstName: "Amanda",
      lastName: "Stuart",
      activities: [
        {
          activityId: "1",
          sessionId: 102,
        },
        {
          activityId: "3",
          sessionId: 302,
        },
      ],
    },
  },
  {
    travelerNumber: 1048,
    firstName: "Amanda",
    lastName: "Reynolds",
    role: "Sales Representative",
    bringingGuest: false,
    activities: [],
    guest: null,
  },
];

const activities = [
  {
    id: "1",
    type: "Excursion",
    name: "Catamaran & Snorkeling",
    sessions: [
      { id: 101, active: true },
      { id: 102, active: true },
    ],
  },
  {
    id: "2",
    type: "Excursion",
    name: "Island Jeep Tour",
    sessions: [{ id: 201, active: true }],
  },
  {
    id: "3",
    type: "Excursion",
    name: "Sunset Dinner Cruise",
    sessions: [{ id: 302, active: true }],
  },
  {
    id: "99",
    type: "Dinner",
    name: "Welcome Dinner",
    sessions: [{ id: 999, active: true }],
  },
];

const successfulResponse = (data) => ({
  ok: true,
  json: async () => data,
});

const mockApi = ({
  registrationData = registrations,
  activityData = activities,
  failRegistrations = false,
  failActivities = false,
} = {}) => {
  const fetchMock = vi.fn(async (url) => {
    if (url.endsWith("/registrations")) {
      return failRegistrations
        ? { ok: false }
        : successfulResponse(registrationData);
    }

    if (url.endsWith("/activities")) {
      return failActivities ? { ok: false } : successfulResponse(activityData);
    }

    throw new Error(`Unexpected API request: ${url}`);
  });

  vi.stubGlobal("fetch", fetchMock);

  return fetchMock;
};

const renderReport = (tripId = "1", preloadedState) => {
  const store = configureStore({
    reducer: {
      registrations: registrationsReducer,
      activities: activitiesReducer,
    },
    preloadedState,
  });

  const path = tripId
    ? `/reports/excursion-list?tripId=${tripId}`
    : "/reports/excursion-list";

  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <ExcursionListReport />
      </MemoryRouter>
    </Provider>,
  );

  return store;
};

const expectNoReportActions = () => {
  expect(
    screen.queryByRole("button", {
      name: "Download CSV",
    }),
  ).not.toBeInTheDocument();

  expect(
    screen.queryByRole("button", {
      name: "Print / Save PDF",
    }),
  ).not.toBeInTheDocument();
};

describe("ExcursionListReport", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockApi();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("uses the preferred name when one is available", async () => {
    renderReport();

    const row = (await screen.findByText("Rob")).closest("tr");

    expect(within(row).getByText("Rob")).toBeInTheDocument();

    expect(within(row).getByText("Henderson")).toBeInTheDocument();

    expect(within(row).getByText("Attendee")).toBeInTheDocument();
  });

  it("uses the first name when no preferred name is available", async () => {
    renderReport();

    const row = (await screen.findByText("Reynolds")).closest("tr");

    expect(within(row).getByText("Amanda")).toBeInTheDocument();

    expect(within(row).getByText("Sales Representative")).toBeInTheDocument();
  });

  it("creates a separate guest row and labels the role as Guest", async () => {
    renderReport();

    const row = (await screen.findByText("Stuart")).closest("tr");

    expect(within(row).getByText("Amanda")).toBeInTheDocument();

    expect(within(row).getByText("Guest")).toBeInTheDocument();

    expect(
      within(row).getByText("Catamaran & Snorkeling, Sunset Dinner Cruise"),
    ).toBeInTheDocument();
  });

  it("shows only activities whose type is Excursion", async () => {
    renderReport();

    const row = (await screen.findByText("Henderson")).closest("tr");

    expect(
      within(row).getByText("Island Jeep Tour, Catamaran & Snorkeling"),
    ).toBeInTheDocument();

    expect(within(row).queryByText("Welcome Dinner")).not.toBeInTheDocument();
  });

  it("shows None when a traveler has no excursions", async () => {
    renderReport();

    const row = (await screen.findByText("Reynolds")).closest("tr");

    expect(within(row).getByText("None")).toBeInTheDocument();
  });

  it("shows the empty state and hides report actions when no registrations exist", async () => {
    mockApi({ registrationData: [] });

    renderReport("2");

    expect(
      await screen.findByText(
        "No excursion information is available for this trip.",
      ),
    ).toBeInTheDocument();

    expectNoReportActions();
  });

  it("downloads the excursion list as CSV", async () => {
    mockApi({
      registrationData: [
        {
          ...registrations[0],
          isActive: true,
        },
        registrations[1],
        {
          travelerNumber: 9999,
          firstName: "Inactive",
          lastName: "ExcludedTraveler",
          isActive: false,
          bringingGuest: false,
          activities: [],
        },
      ],
    });
    const createObjectURL = vi.fn(() => "blob:test-url");

    const revokeObjectURL = vi.fn();

    vi.stubGlobal("URL", {
      createObjectURL,
      revokeObjectURL,
    });

    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    renderReport();

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Download CSV",
      }),
    );

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);

    expect(revokeObjectURL).toHaveBeenCalledWith("blob:test-url");

    const blob = createObjectURL.mock.calls[0][0];

    expect(blob).toBeInstanceOf(Blob);

    const csvContent = await new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;

      reader.readAsText(blob);
    });

    expect(csvContent).toContain(
      '"First / Preferred Name","Last Name","Role","Excursions"',
    );

    expect(csvContent).toContain(
      '"Rob","Henderson","Attendee","Island Jeep Tour; Catamaran & Snorkeling"',
    );

    expect(csvContent).toContain(
      '"Amanda","Stuart","Guest","Catamaran & Snorkeling; Sunset Dinner Cruise"',
    );

    expect(csvContent).not.toContain("Welcome Dinner");
    expect(csvContent).toContain('"Amanda","Reynolds"');
    expect(csvContent).not.toContain("ExcludedTraveler");
  });

  it("prints the excursion list", async () => {
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});

    renderReport();

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Print / Save PDF",
      }),
    );

    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  it("fetches both API endpoints using the selected trip ID", async () => {
    const fetchMock = mockApi();

    const store = renderReport("trip-123");

    await screen.findByText("Rob");

    expect(fetchMock).toHaveBeenCalledTimes(2);

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8080/api/trips/trip-123/registrations",
    );

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8080/api/trips/trip-123/activities",
    );

    expect(store.getState().registrations.byTrip["trip-123"]).toEqual(
      registrations,
    );

    expect(store.getState().activities.byTrip["trip-123"]).toEqual(activities);
  });

  it("uses the current activity name instead of the stored selection name", async () => {
    mockApi({
      registrationData: [
        {
          ...registrations[0],
          bringingGuest: false,
          activities: [
            {
              activityId: "2",
              sessionId: 201,
              type: "Excursion",
              name: "Old Jeep Tour Name",
            },
          ],
        },
      ],
    });

    renderReport();

    expect(await screen.findByText("Island Jeep Tour")).toBeInTheDocument();

    expect(screen.queryByText("Old Jeep Tour Name")).not.toBeInTheDocument();
  });

  it("uses the current activity type instead of the stored selection type", async () => {
    mockApi({
      registrationData: [
        {
          ...registrations[0],
          bringingGuest: false,
          activities: [
            {
              activityId: "99",
              sessionId: 999,
              type: "Excursion",
              name: "Welcome Dinner",
            },
          ],
        },
      ],
    });

    renderReport();

    const row = (await screen.findByText("Henderson")).closest("tr");

    expect(within(row).getByText("None")).toBeInTheDocument();

    expect(within(row).queryByText("Welcome Dinner")).not.toBeInTheDocument();
  });

  it("ignores selections with unknown activity IDs", async () => {
    mockApi({
      registrationData: [
        {
          ...registrations[0],
          bringingGuest: false,
          activities: [
            {
              activityId: "unknown-id",
              sessionId: 9999,
              type: "Excursion",
              name: "Unknown Excursion",
            },
          ],
        },
      ],
    });

    renderReport();

    const row = (await screen.findByText("Henderson")).closest("tr");

    expect(within(row).getByText("None")).toBeInTheDocument();

    expect(screen.queryByText("Unknown Excursion")).not.toBeInTheDocument();
  });

  it("excludes a guest when bringingGuest is false", async () => {
    mockApi({
      registrationData: [
        {
          ...registrations[0],
          bringingGuest: false,
        },
      ],
    });

    renderReport();

    await screen.findByText("Henderson");

    expect(screen.queryByText("Stuart")).not.toBeInTheDocument();

    expect(screen.queryByText("Guest")).not.toBeInTheDocument();
  });

  it("handles missing traveler and guest activity selections", async () => {
    mockApi({
      registrationData: [
        {
          ...registrations[0],
          activities: undefined,
          guest: {
            ...registrations[0].guest,
            activities: null,
          },
        },
      ],
    });

    renderReport();

    const travelerRow = (await screen.findByText("Henderson")).closest("tr");

    const guestRow = screen.getByText("Stuart").closest("tr");

    expect(within(travelerRow).getByText("None")).toBeInTheDocument();

    expect(within(guestRow).getByText("None")).toBeInTheDocument();
  });

  it("uses the guest's preferred name when available", async () => {
    mockApi({
      registrationData: [
        {
          ...registrations[0],
          guest: {
            ...registrations[0].guest,
            preferredName: "Mandy",
          },
        },
      ],
    });

    renderReport();

    const row = (await screen.findByText("Stuart")).closest("tr");

    expect(within(row).getByText("Mandy")).toBeInTheDocument();
  });

  it.each(["registrations", "activities"])(
    "waits for the %s API before displaying or exporting the report",
    async (pendingEndpoint) => {
      let resolvePending;

      const pendingResponse = new Promise((resolve) => {
        resolvePending = resolve;
      });

      vi.stubGlobal(
        "fetch",
        vi.fn((url) => {
          if (url.endsWith(`/${pendingEndpoint}`)) {
            return pendingResponse;
          }

          return Promise.resolve(
            successfulResponse(
              url.endsWith("/registrations") ? registrations : activities,
            ),
          );
        }),
      );

      const store = renderReport();

      expect(
        screen.getByText("Loading excursion information..."),
      ).toBeInTheDocument();

      const completedEndpoint =
        pendingEndpoint === "registrations" ? "activities" : "registrations";

      await waitFor(() => {
        expect(store.getState()[completedEndpoint].byTrip["1"]).toBeDefined();
      });

      expect(
        screen.getByText("Loading excursion information..."),
      ).toBeInTheDocument();

      expectNoReportActions();

      expect(screen.queryByRole("table")).not.toBeInTheDocument();

      await act(async () => {
        resolvePending(
          successfulResponse(
            pendingEndpoint === "registrations" ? registrations : activities,
          ),
        );
      });

      expect(await screen.findByText("Rob")).toBeInTheDocument();

      expect(
        screen.getByRole("button", {
          name: "Download CSV",
        }),
      ).toBeInTheDocument();

      expect(
        screen.getByRole("button", {
          name: "Print / Save PDF",
        }),
      ).toBeInTheDocument();
    },
  );

  it("displays an error when the registrations API fails", async () => {
    mockApi({ failRegistrations: true });

    renderReport();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Failed to load registrations",
    );

    expectNoReportActions();

    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("displays an error when the activities API fails", async () => {
    mockApi({ failActivities: true });

    renderReport();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Failed to load activities",
    );

    expectNoReportActions();

    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("does not fetch data when no trip ID is provided", () => {
    const fetchMock = mockApi();

    renderReport(null);

    expect(screen.getByText("No trip was selected.")).toBeInTheDocument();

    expect(fetchMock).not.toHaveBeenCalled();

    expectNoReportActions();
  });

  it("refreshes cached registrations and activities before displaying the report", async () => {
    const cachedRegistrations = [
      {
        ...registrations[0],
        preferredName: "Outdated Traveler",
      },
    ];

    const cachedActivities = activities.map((activity) => ({
      ...activity,
      name: "Outdated Activity",
    }));

    renderReport("1", {
      registrations: {
        byTrip: {
          1: cachedRegistrations,
        },
        status: "succeeded",
        error: null,
      },
      activities: {
        byTrip: {
          1: cachedActivities,
        },
        loading: false,
        error: null,
      },
    });

    expect(
      screen.getByText("Loading excursion information..."),
    ).toBeInTheDocument();

    expectNoReportActions();

    expect(screen.queryByText("Outdated Traveler")).not.toBeInTheDocument();

    expect(await screen.findByText("Rob")).toBeInTheDocument();

    expect(screen.queryByText("Outdated Activity")).not.toBeInTheDocument();

    expect(
      screen.getByText("Island Jeep Tour, Catamaran & Snorkeling"),
    ).toBeInTheDocument();
  });
  it("excludes inactive travelers from excursion reporting", async () => {
    mockApi({
      registrationData: [
        {
          ...registrations[0],
          isActive: true,
        },
        {
          travelerNumber: 9999,
          firstName: "Inactive",
          lastName: "ExcludedTraveler",
          bringingGuest: false,
          isActive: false,
          activities: [],
        },
        registrations[1],
      ],
    });

    renderReport();

    expect(await screen.findByText("Henderson")).toBeInTheDocument();

    expect(screen.getByText("Reynolds")).toBeInTheDocument();

    expect(screen.queryByText("ExcludedTraveler")).not.toBeInTheDocument();
  });
});
