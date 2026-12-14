import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test, vi } from "vitest";
import MailingLabelReport from "../../pages/MailingLabelReport";
import registrationsReducer from "../../store/registrationsSlice";

const renderReport = (
  registrationsByTrip = {},
  {
    initialEntry = "/reports/mailing-labels?tripId=1",
    preloadedRegistrations = {},
    responseStatus = 200,
    pending = false,
  } = {},
) => {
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
        <MailingLabelReport />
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

describe("MailingLabelReport", () => {
  test("displays traveler and guest with the last name only once when they share a last name", async () => {
    renderReport({
      1: [
        {
          firstName: "Mary",
          lastName: "Jones",
          address: {
            street: "12345 Oak Street",
            city: "Ridgewood",
            state: "CA",
            zipCode: "90211",
          },
          bringingGuest: true,
          guest: {
            firstName: "Josh",
            lastName: "Jones",
          },
        },
      ],
    });

    expect(
      await screen.findByRole("cell", {
        name: "Mary and Josh Jones",
      }),
    ).toBeInTheDocument();

    expect(
      await screen.findByRole("cell", {
        name: "12345 Oak Street",
      }),
    ).toBeInTheDocument();

    expect(
      await screen.findByRole("cell", {
        name: "Ridgewood",
      }),
    ).toBeInTheDocument();
  });
  test("displays both last names when the traveler and guest have different last names", async () => {
    renderReport({
      1: [
        {
          firstName: "Mary",
          lastName: "Jones",
          address: {
            street: "123456 Tree Lawn St",
            city: "Glendale",
            state: "CO",
            zipCode: "80211",
          },
          bringingGuest: true,
          guest: {
            firstName: "Josh",
            lastName: "Stuart",
          },
        },
      ],
    });

    expect(
      await screen.findByRole("cell", {
        name: "Mary Jones and Josh Stuart",
      }),
    ).toBeInTheDocument();

    expect(
      await screen.findByRole("cell", {
        name: "123456 Tree Lawn St",
      }),
    ).toBeInTheDocument();

    expect(
      await screen.findByRole("cell", {
        name: "Glendale",
      }),
    ).toBeInTheDocument();

    expect(
      await screen.findByRole("cell", {
        name: "CO",
      }),
    ).toBeInTheDocument();

    expect(
      await screen.findByRole("cell", {
        name: "80211",
      }),
    ).toBeInTheDocument();
  });
  test("displays only the traveler name when there is no guest", async () => {
    renderReport({
      1: [
        {
          firstName: "Mary",
          lastName: "Jones",
          address: {
            street: "12345 Oak Street",
            city: "Ridgewood",
            state: "CA",
            zipCode: "90211",
          },
        },
      ],
    });

    expect(
      await screen.findByRole("cell", {
        name: "Mary Jones",
      }),
    ).toBeInTheDocument();

    expect(screen.queryByText(/and/i)).not.toBeInTheDocument();
  });
  test("shows an empty state and hides the download button when there are no mailing labels", async () => {
    renderReport({
      1: [],
    });

    expect(
      await screen.findByText("No mailing labels are available for this trip."),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("button", {
        name: "Download CSV",
      }),
    ).not.toBeInTheDocument();
  });
  test("downloads a CSV containing the mailing label data", async () => {
    const user = userEvent.setup();

    const createObjectURL = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:mailing-labels");

    const revokeObjectURL = vi
      .spyOn(URL, "revokeObjectURL")
      .mockImplementation(() => {});

    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    renderReport({
      1: [
        {
          firstName: "Mary",
          lastName: "Jones",
          isActive: true,
          address: {
            street: "12345 Oak Street",
            city: "Ridgewood",
            state: "CA",
            zipCode: "90211",
          },
          bringingGuest: true,
          guest: {
            firstName: "Josh",
            lastName: "Jones",
          },
        },
        {
          firstName: "Inactive",
          lastName: "ExcludedTraveler",
          isActive: false,
          address: {
            street: "999 Excluded Street",
          },
        },
        {
          firstName: "Legacy",
          lastName: "Traveler",
        },
      ],
    });

    await user.click(
      await screen.findByRole("button", {
        name: "Download CSV",
      }),
    );

    expect(createObjectURL).toHaveBeenCalledTimes(1);

    const blob = createObjectURL.mock.calls[0][0];

    expect(blob).toBeInstanceOf(Blob);

    const csvContent = await new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;

      reader.readAsText(blob);
    });

    expect(csvContent).toContain("Mary and Josh Jones");
    expect(csvContent).toContain("Legacy Traveler");
    expect(csvContent).not.toContain("ExcludedTraveler");
    expect(csvContent).not.toContain("999 Excluded Street");

    expect(click).toHaveBeenCalledTimes(1);

    expect(revokeObjectURL).toHaveBeenCalledWith("blob:mailing-labels");

    createObjectURL.mockRestore();
    revokeObjectURL.mockRestore();
    click.mockRestore();
  });
  test("properly escapes commas and quotation marks in CSV values", async () => {
    const user = userEvent.setup();

    const originalBlob = globalThis.Blob;

    const blobMock = vi.fn(function (content, options) {
      this.content = content;
      this.options = options;
    });

    globalThis.Blob = blobMock;

    const createObjectURL = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:mailing-labels");

    const revokeObjectURL = vi
      .spyOn(URL, "revokeObjectURL")
      .mockImplementation(() => {});

    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    renderReport({
      1: [
        {
          firstName: 'Mary "MJ"',
          lastName: "Jones",
          address: {
            street: "123 Oak Street, Apt 4",
            city: "Ridgewood",
            state: "CA",
            zipCode: "90211",
          },
        },
      ],
    });

    await user.click(
      await screen.findByRole("button", {
        name: "Download CSV",
      }),
    );

    expect(blobMock).toHaveBeenCalledTimes(1);

    const csvContent = blobMock.mock.calls[0][0][0];

    expect(csvContent).toContain(
      '"Mary ""MJ"" Jones","123 Oak Street, Apt 4","Ridgewood","CA","90211"',
    );

    globalThis.Blob = originalBlob;
    createObjectURL.mockRestore();
    revokeObjectURL.mockRestore();
    click.mockRestore();
  });

  test("fetches registrations for the selected trip and stores them in Redux", async () => {
    const registrations = [
      {
        travelerNumber: 1001,
        firstName: "Mary",
        lastName: "Jones",
      },
    ];

    const { store, fetchMock } = renderReport({
      1: registrations,
    });

    expect(
      await screen.findByRole("cell", {
        name: "Mary Jones",
      }),
    ).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8080/api/trips/1/registrations",
    );

    expect(store.getState().registrations.byTrip["1"]).toEqual(registrations);
  });

  test("excludes guests who are not attending the trip", async () => {
    renderReport({
      1: [
        {
          firstName: "Mary",
          lastName: "Jones",
          bringingGuest: false,
          guest: {
            firstName: "Josh",
            lastName: "Jones",
          },
        },
      ],
    });

    expect(
      await screen.findByRole("cell", {
        name: "Mary Jones",
      }),
    ).toBeInTheDocument();

    expect(screen.queryByText(/Josh/i)).not.toBeInTheDocument();
  });

  test.each([
    null,
    {},
    { firstName: "", lastName: "" },
    { firstName: "   ", lastName: "   " },
    { firstName: "Josh", lastName: "" },
    { firstName: "", lastName: "Jones" },
  ])("excludes unnamed or incomplete guests: %j", async (guest) => {
    renderReport({
      1: [
        {
          firstName: "Mary",
          lastName: "Jones",
          bringingGuest: true,
          guest,
        },
      ],
    });

    expect(
      await screen.findByRole("cell", {
        name: "Mary Jones",
      }),
    ).toBeInTheDocument();

    expect(
      screen.queryByText(/and|unidentified|unknown/i),
    ).not.toBeInTheDocument();
  });

  test("trims names and compares shared last names without case sensitivity", async () => {
    renderReport({
      1: [
        {
          firstName: "  Mary  ",
          lastName: " Jones ",
          bringingGuest: true,
          guest: {
            firstName: " Josh ",
            lastName: " jones ",
          },
        },
      ],
    });

    expect(
      await screen.findByRole("cell", {
        name: "Mary and Josh Jones",
      }),
    ).toBeInTheDocument();
  });

  test("hides cached mailing labels and download button while loading", () => {
    renderReport(
      {},
      {
        pending: true,
        preloadedRegistrations: {
          1: [
            {
              firstName: "Cached",
              lastName: "Traveler",
            },
          ],
        },
      },
    );

    expect(screen.getByText("Loading mailing labels...")).toBeInTheDocument();

    expect(screen.queryByText("Cached Traveler")).not.toBeInTheDocument();

    expect(
      screen.queryByRole("button", {
        name: "Download CSV",
      }),
    ).not.toBeInTheDocument();
  });

  test("displays an error and prevents downloading cached labels when the server fails", async () => {
    renderReport(
      {},
      {
        responseStatus: 500,
        preloadedRegistrations: {
          1: [
            {
              firstName: "Cached",
              lastName: "Traveler",
            },
          ],
        },
      },
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Failed to load mailing labels.",
    );

    expect(screen.queryByText("Cached Traveler")).not.toBeInTheDocument();

    expect(
      screen.queryByRole("button", {
        name: "Download CSV",
      }),
    ).not.toBeInTheDocument();
  });

  test("does not fetch registrations when no trip is selected", () => {
    const { fetchMock } = renderReport(
      {},
      {
        initialEntry: "/reports/mailing-labels",
      },
    );

    expect(screen.getByText("No trip selected.")).toBeInTheDocument();

    expect(fetchMock).not.toHaveBeenCalled();

    expect(
      screen.queryByRole("button", {
        name: "Download CSV",
      }),
    ).not.toBeInTheDocument();
  });

  test("replaces cached mailing labels with current server data", async () => {
    renderReport(
      {
        1: [
          {
            firstName: "Mary",
            lastName: "Jones",
            address: {
              street: "456 New Street",
              city: "Cleveland",
              state: "OH",
              zipCode: "44101",
            },
          },
        ],
      },
      {
        preloadedRegistrations: {
          1: [
            {
              firstName: "Mary",
              lastName: "Jones",
              address: {
                street: "123 Old Street",
              },
            },
          ],
        },
      },
    );

    expect(
      await screen.findByRole("cell", {
        name: "456 New Street",
      }),
    ).toBeInTheDocument();

    expect(screen.queryByText("123 Old Street")).not.toBeInTheDocument();

    expect(
      screen.getByRole("button", {
        name: "Download CSV",
      }),
    ).toBeEnabled();
  });
  test("excludes inactive travelers from mailing labels", async () => {
    renderReport({
      1: [
        {
          travelerNumber: "1001",
          firstName: "Alex",
          lastName: "Traveler",
          isActive: true,
        },
        {
          travelerNumber: "1002",
          firstName: "Inactive",
          lastName: "Traveler",
          isActive: false,
        },
        {
          travelerNumber: "1003",
          firstName: "Legacy",
          lastName: "Traveler",
        },
      ],
    });

    expect(
      await screen.findByRole("cell", { name: "Alex Traveler" }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("cell", { name: "Legacy Traveler" }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("cell", { name: "Inactive Traveler" }),
    ).not.toBeInTheDocument();
  });
});
