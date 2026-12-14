import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { afterEach, describe, expect, test, vi } from "vitest";
import EmailAddressReport from "../../pages/EmailAddressReport";
import registrationsReducer from "../../store/registrationsSlice";

const getCopyButton = () =>
  screen.getByRole("button", {
    name: "Copy All Addresses",
  });

const TripNavigation = () => {
  const navigate = useNavigate();

  return (
    <button
      type="button"
      onClick={() => navigate("/reports/email-addresses?tripId=2")}
    >
      Switch Trip
    </button>
  );
};

const renderEmailAddressReport = ({
  initialEntry = "/reports/email-addresses?tripId=1",
  registrationsByTrip = {},
  preloadedRegistrations = {},
  responseStatus = 200,
  pending = false,
} = {}) => {
  const fetchMock = vi.fn(async (url) => {
    if (pending) {
      return new Promise(() => {});
    }

    const match = String(url).match(/\/api\/trips\/([^/]+)\/registrations$/);

    if (!match) {
      throw new Error(`Unexpected request: ${url}`);
    }

    return {
      ok: responseStatus >= 200 && responseStatus < 300,
      status: responseStatus,
      json: async () => registrationsByTrip[match[1]] ?? [],
    };
  });

  vi.stubGlobal("fetch", fetchMock);

  const store = configureStore({
    reducer: {
      registrations: registrationsReducer,
    },
    preloadedState: {
      registrations: {
        byTrip: preloadedRegistrations,
        status: "idle",
        error: null,
      },
    },
  });

  const result = render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <EmailAddressReport />
        <TripNavigation />
      </MemoryRouter>
    </Provider>,
  );

  return {
    ...result,
    store,
    fetchMock,
  };
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("EmailAddressReport", () => {
  test("fetches and displays primary traveler email addresses", async () => {
    const registrations = [
      {
        travelerNumber: "1001",
        email: "alex@example.com",
      },
      {
        travelerNumber: "1002",
        email: "taylor@example.com",
      },
    ];

    const { store, fetchMock } = renderEmailAddressReport({
      registrationsByTrip: {
        1: registrations,
      },
    });

    expect(
      screen.getByRole("heading", {
        name: "E-Mail Address List",
      }),
    ).toBeInTheDocument();

    expect(
      await screen.findByText("alex@example.com, taylor@example.com"),
    ).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8080/api/trips/1/registrations",
    );

    expect(store.getState().registrations.byTrip["1"]).toEqual(registrations);

    expect(getCopyButton()).toBeEnabled();
  });

  test("includes accompanying guest email addresses", async () => {
    renderEmailAddressReport({
      registrationsByTrip: {
        1: [
          {
            travelerNumber: "1001",
            email: "alex@example.com",
            bringingGuest: true,
            guest: {
              email: "jamie@example.com",
            },
          },
        ],
      },
    });

    expect(
      await screen.findByText("alex@example.com, jamie@example.com"),
    ).toBeInTheDocument();
  });

  test("removes duplicate email addresses", async () => {
    renderEmailAddressReport({
      registrationsByTrip: {
        1: [
          {
            travelerNumber: "1001",
            email: "shared@example.com",
            bringingGuest: true,
            guest: {
              email: "shared@example.com",
            },
          },
          {
            travelerNumber: "1002",
            email: "taylor@example.com",
          },
        ],
      },
    });

    expect(
      await screen.findByText("shared@example.com, taylor@example.com"),
    ).toBeInTheDocument();

    expect(
      screen.queryByText(
        "shared@example.com, taylor@example.com, shared@example.com",
      ),
    ).not.toBeInTheDocument();
  });

  test("excludes email addresses of non-accompanying guests", async () => {
    renderEmailAddressReport({
      registrationsByTrip: {
        1: [
          {
            travelerNumber: "1001",
            email: "alex@example.com",
            bringingGuest: false,
            guest: {
              email: "excluded@example.com",
            },
          },
        ],
      },
    });

    expect(await screen.findByText("alex@example.com")).toBeInTheDocument();

    expect(screen.queryByText(/excluded@example.com/)).not.toBeInTheDocument();
  });

  test("handles an accompanying guest without a guest record", async () => {
    renderEmailAddressReport({
      registrationsByTrip: {
        1: [
          {
            travelerNumber: "1001",
            email: "alex@example.com",
            bringingGuest: true,
            guest: null,
          },
        ],
      },
    });

    expect(await screen.findByText("alex@example.com")).toBeInTheDocument();
  });

  test("trims email addresses and excludes missing or blank values", async () => {
    renderEmailAddressReport({
      registrationsByTrip: {
        1: [
          {
            email: "  alex@example.com  ",
            bringingGuest: true,
            guest: {
              email: "  jamie@example.com ",
            },
          },
          {
            email: "",
          },
          {
            email: null,
          },
          {
            email: "   ",
            bringingGuest: true,
            guest: {
              email: "   ",
            },
          },
          {
            email: 12345,
          },
          {
            travelerNumber: "1006",
          },
          {
            email: "alex@example.com",
          },
        ],
      },
    });

    expect(
      await screen.findByText("alex@example.com, jamie@example.com"),
    ).toBeInTheDocument();
  });

  test("preserves primary traveler addresses before guest addresses", async () => {
    renderEmailAddressReport({
      registrationsByTrip: {
        1: [
          {
            email: "alex@example.com",
            bringingGuest: true,
            guest: {
              email: "jamie@example.com",
            },
          },
          {
            email: "taylor@example.com",
            bringingGuest: true,
            guest: {
              email: "morgan@example.com",
            },
          },
        ],
      },
    });

    expect(
      await screen.findByText(
        "alex@example.com, taylor@example.com, jamie@example.com, morgan@example.com",
      ),
    ).toBeInTheDocument();
  });

  test("includes a guest email when the primary traveler has no email", async () => {
    renderEmailAddressReport({
      registrationsByTrip: {
        1: [
          {
            email: null,
            bringingGuest: true,
            guest: {
              email: "jamie@example.com",
            },
          },
        ],
      },
    });

    expect(await screen.findByText("jamie@example.com")).toBeInTheDocument();

    expect(getCopyButton()).toBeEnabled();
  });

  test("displays loading state and disables copying while fetching", () => {
    renderEmailAddressReport({
      pending: true,
      preloadedRegistrations: {
        1: [
          {
            email: "cached@example.com",
          },
        ],
      },
    });

    expect(screen.getByText("Loading email addresses...")).toBeInTheDocument();

    expect(getCopyButton()).toBeDisabled();

    expect(screen.queryByText("cached@example.com")).not.toBeInTheDocument();
  });

  test("displays an error and disables copying when the server fails", async () => {
    renderEmailAddressReport({
      responseStatus: 500,
      preloadedRegistrations: {
        1: [
          {
            email: "cached@example.com",
          },
        ],
      },
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Failed to load email addresses.",
    );

    expect(getCopyButton()).toBeDisabled();

    expect(screen.queryByText("cached@example.com")).not.toBeInTheDocument();
  });

  test("displays an empty message when no registrations exist", async () => {
    renderEmailAddressReport({
      registrationsByTrip: {
        1: [],
      },
    });

    expect(
      await screen.findByText("No email addresses found for this trip."),
    ).toBeInTheDocument();

    expect(getCopyButton()).toBeDisabled();
  });

  test("disables copying when registrations contain no usable email addresses", async () => {
    renderEmailAddressReport({
      registrationsByTrip: {
        1: [
          {
            email: "   ",
            bringingGuest: true,
            guest: {
              email: null,
            },
          },
          {
            email: "",
          },
        ],
      },
    });

    expect(
      await screen.findByText("No email addresses found for this trip."),
    ).toBeInTheDocument();

    expect(getCopyButton()).toBeDisabled();
  });

  test("does not fetch registrations when no trip is selected", () => {
    const { fetchMock } = renderEmailAddressReport({
      initialEntry: "/reports/email-addresses",
    });

    expect(screen.getByText("No trip selected.")).toBeInTheDocument();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(getCopyButton()).toBeDisabled();
  });

  test("replaces cached registration data with current server data", async () => {
    renderEmailAddressReport({
      preloadedRegistrations: {
        1: [
          {
            email: "old@example.com",
          },
        ],
      },
      registrationsByTrip: {
        1: [
          {
            email: "updated@example.com",
          },
        ],
      },
    });

    expect(await screen.findByText("updated@example.com")).toBeInTheDocument();

    expect(screen.queryByText("old@example.com")).not.toBeInTheDocument();
  });

  test("copies the exact comma-separated list and displays confirmation", async () => {
    const user = userEvent.setup();

    const writeText = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue(undefined);

    renderEmailAddressReport({
      registrationsByTrip: {
        1: [
          {
            email: "alex@example.com",
            bringingGuest: true,
            guest: {
              email: "jamie@example.com",
            },
          },
        ],
      },
    });

    await screen.findByText("alex@example.com, jamie@example.com");

    await user.click(getCopyButton());

    expect(writeText).toHaveBeenCalledTimes(1);

    expect(writeText).toHaveBeenCalledWith(
      "alex@example.com, jamie@example.com",
    );

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Email addresses copied!",
    );
  });

  test("displays feedback when clipboard access fails", async () => {
    const user = userEvent.setup();

    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(
      new Error("Permission denied"),
    );

    renderEmailAddressReport({
      registrationsByTrip: {
        1: [
          {
            email: "alex@example.com",
          },
        ],
      },
    });

    await screen.findByText("alex@example.com");

    await user.click(getCopyButton());

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Unable to copy email addresses.",
    );

    expect(getCopyButton()).toBeEnabled();
  });

  test("fetches the new trip and resets clipboard feedback when switching trips", async () => {
    const user = userEvent.setup();

    const writeText = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue(undefined);

    const { fetchMock, store } = renderEmailAddressReport({
      registrationsByTrip: {
        1: [
          {
            email: "alex@example.com",
          },
        ],
        2: [
          {
            email: "taylor@example.com",
            bringingGuest: true,
            guest: {
              email: "morgan@example.com",
            },
          },
        ],
      },
    });

    await screen.findByText("alex@example.com");

    await user.click(getCopyButton());

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Email addresses copied!",
    );

    await user.click(
      screen.getByRole("button", {
        name: "Switch Trip",
      }),
    );

    expect(
      await screen.findByText("taylor@example.com, morgan@example.com"),
    ).toBeInTheDocument();

    expect(screen.queryByText("alex@example.com")).not.toBeInTheDocument();

    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8080/api/trips/2/registrations",
    );

    expect(store.getState().registrations.byTrip["1"]).toEqual([
      {
        email: "alex@example.com",
      },
    ]);

    await user.click(getCopyButton());

    expect(writeText).toHaveBeenLastCalledWith(
      "taylor@example.com, morgan@example.com",
    );

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Email addresses copied!",
    );
  });
  test("excludes inactive travelers from displayed and copied email addresses", async () => {
    const user = userEvent.setup();

    const writeText = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue(undefined);

    renderEmailAddressReport({
      registrationsByTrip: {
        1: [
          {
            travelerNumber: "1001",
            isActive: true,
            email: "active@example.com",
          },
          {
            travelerNumber: "1002",
            isActive: false,
            email: "inactive@example.com",
          },
          {
            travelerNumber: "1003",
            email: "legacy@example.com",
          },
        ],
      },
    });

    const expectedAddresses = "active@example.com, legacy@example.com";

    expect(await screen.findByText(expectedAddresses)).toBeInTheDocument();

    expect(screen.queryByText(/inactive@example.com/)).not.toBeInTheDocument();

    await user.click(getCopyButton());

    expect(writeText).toHaveBeenCalledWith(expectedAddresses);
  });
});
