import { render, screen, within } from "@testing-library/react";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import FlightBookingReport from "../../pages/FlightBookingReport";
import tripsReducer from "../../store/tripsSlice";
import registrationsReducer from "../../store/registrationsSlice";

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise(() => {})),
  );
});

const renderFlightBookingReport = ({
  initialEntry = "/reports/flight-booking?tripId=1",
  registrationsByTrip = {},
} = {}) => {
  const store = configureStore({
    reducer: {
      trips: tripsReducer,
      registrations: registrationsReducer,
    },
    preloadedState: {
      trips: {
        items: [
          {
            id: "1",
            name: "Test Trip",
            destination: "Orlando, FL",
          },
        ],
        status: "idle",
        error: null,
      },
      registrations: {
        byTrip: registrationsByTrip,
        status: "idle",
        error: null,
      },
    },
  });

  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <FlightBookingReport />
      </MemoryRouter>
    </Provider>,
  );
};

describe("FlightBookingReport", () => {
  test("displays no report available and disables printing when no travelers require flight booking", () => {
    const registrationsByTrip = {
      1: [
        {
          travelerNumber: "1001",
          firstName: "Alex",
          lastName: "Traveler",
          bringingGuest: false,
          airport: "",
        },
      ],
    };

    renderFlightBookingReport({
      registrationsByTrip,
    });

    expect(
      screen.getByRole("heading", {
        name: "No Flight Booking Report Available",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        "No travelers requiring GRA flight booking were found for this trip.",
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", {
        name: "Print / Save as PDF",
      }),
    ).toBeDisabled();

    expect(
      screen.queryByRole("heading", {
        name: "Flight Booking Report",
      }),
    ).not.toBeInTheDocument();
  });
  test("displays a primary traveler requiring flight booking", () => {
    const registrationsByTrip = {
      1: [
        {
          travelerNumber: "1001",
          firstName: "Alex",
          lastName: "Traveler",
          bringingGuest: false,
          airport: "CLE",
          dateOfBirth: "1985-06-15",
          sex: "Male",
          passportNumber: "",
          passportExpiration: "",
          tsaPrecheck: true,
          address: {
            street: "123 Main Street",
            city: "Cleveland",
            state: "OH",
            zipCode: "44113",
          },
        },
      ],
    };

    renderFlightBookingReport({
      registrationsByTrip,
    });

    expect(
      screen.getByRole("heading", {
        name: "Flight Booking Report",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByText("1 traveler requiring flight booking"),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("cell", {
        name: "CLE",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("cell", {
        name: "Primary",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("cell", {
        name: "Alex",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("cell", {
        name: "Traveler",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("cell", {
        name: "Yes",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("cell", {
        name: "123 Main Street",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("cell", {
        name: "Cleveland",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("cell", {
        name: "OH",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("cell", {
        name: "44113",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("cell", {
        name: "N/A",
      }),
    ).toHaveLength(3);

    expect(
      screen.getByRole("button", {
        name: "Print / Save as PDF",
      }),
    ).toBeEnabled();
    expect(
      screen.queryByRole("columnheader", {
        name: "Nationality",
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole("columnheader", {
        name: "Citizenship",
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole("columnheader", {
        name: "Accommodations",
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole("columnheader", {
        name: "Dietary",
      }),
    ).not.toBeInTheDocument();
  });
  test("displays a guest requiring flight booking", () => {
    const registrationsByTrip = {
      1: [
        {
          travelerNumber: "1001",
          firstName: "Alex",
          lastName: "Traveler",
          bringingGuest: true,
          airport: "",
          guest: {
            firstName: "Jamie",
            lastName: "Guest",
            airport: "ORD",
            dateOfBirth: "1990-08-20",
            sex: "Female",
            passportNumber: "P12345678",
            passportExpiration: "2030-08-20",
            tsaPrecheck: false,
            address: {
              street: "456 Oak Avenue",
              city: "Chicago",
              state: "IL",
              zipCode: "60601",
            },
          },
        },
      ],
    };

    renderFlightBookingReport({
      registrationsByTrip,
    });

    expect(
      screen.getByText("1 traveler requiring flight booking"),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("cell", {
        name: "ORD",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("cell", {
        name: "Jamie",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("cell", {
        name: "P12345678",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("cell", {
        name: "2030-08-20",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("cell", {
        name: "No",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("cell", {
        name: "456 Oak Avenue",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("cell", {
        name: "Chicago",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("cell", {
        name: "IL",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("cell", {
        name: "60601",
      }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("cell", {
        name: "Alex",
      }),
    ).not.toBeInTheDocument();
  });
  test("does not group a primary traveler with a guest who does not require flight booking", () => {
    const registrationsByTrip = {
      1: [
        {
          travelerNumber: "1001",
          firstName: "Alex",
          lastName: "Traveler",
          bringingGuest: true,
          airport: "CLE",
          tsaPrecheck: true,
          guest: {
            firstName: "Jamie",
            lastName: "Guest",
            airport: "",
            tsaPrecheck: false,
          },
        },
      ],
    };

    renderFlightBookingReport({
      registrationsByTrip,
    });

    expect(
      screen.getByText("1 traveler requiring flight booking"),
    ).toBeInTheDocument();

    const alexCell = screen.getByRole("cell", {
      name: "Alex",
    });
    const alexRow = alexCell.closest("tr");

    expect(
      within(alexRow).getByRole("cell", {
        name: "CLE",
      }),
    ).toBeInTheDocument();

    expect(alexRow).not.toHaveClass("flight-booking-primary-with-guest");

    expect(
      screen.queryByRole("cell", {
        name: "Jamie",
      }),
    ).not.toBeInTheDocument();
  });
  test("displays both primary traveler and guest when both require flight booking", () => {
    const registrationsByTrip = {
      1: [
        {
          travelerNumber: "1001",
          firstName: "Alex",
          lastName: "Traveler",
          bringingGuest: true,
          airport: "CLE",
          tsaPrecheck: true,
          guest: {
            firstName: "Jamie",
            lastName: "Guest",
            airport: "ORD",
            tsaPrecheck: false,
          },
        },
      ],
    };

    renderFlightBookingReport({
      registrationsByTrip,
    });

    expect(
      screen.getByText("2 travelers requiring flight booking"),
    ).toBeInTheDocument();

    const alexCell = screen.getByRole("cell", {
      name: "Alex",
    });
    const alexRow = alexCell.closest("tr");

    expect(
      within(alexRow).getByRole("cell", {
        name: "CLE",
      }),
    ).toBeInTheDocument();

    expect(
      within(alexRow).getByRole("cell", {
        name: "Primary",
      }),
    ).toBeInTheDocument();

    expect(
      within(alexRow).getByRole("cell", {
        name: "Yes",
      }),
    ).toBeInTheDocument();

    const jamieCell = screen.getByRole("cell", {
      name: "Jamie",
    });
    const jamieRow = jamieCell.closest("tr");
    expect(alexRow).toHaveClass("flight-booking-primary-with-guest");
    expect(jamieRow).toHaveClass("flight-booking-guest-row");

    expect(alexRow.nextElementSibling).toBe(jamieRow);

    expect(
      within(jamieRow).getByRole("cell", {
        name: "ORD",
      }),
    ).toBeInTheDocument();

    expect(within(jamieRow).getAllByRole("cell")[1]).toHaveTextContent("Guest");

    expect(
      within(jamieRow).getByRole("cell", {
        name: "No",
      }),
    ).toBeInTheDocument();
  });

  test.each([
    ["2020-08-12", "2021-05-18", "2020-08-12", "2021-05-18"],
    [null, "2021-05-18", "N/A", "2021-05-18"],
    ["2020-08-12", null, "2020-08-12", "N/A"],
    [undefined, undefined, "N/A", "N/A"],
  ])(
    "displays primary passport issue date %s and guest passport issue date %s",
    (primaryDate, guestDate, expectedPrimary, expectedGuest) => {
      renderFlightBookingReport({
        registrationsByTrip: {
          1: [
            {
              travelerNumber: "1001",
              firstName: "Alex",
              lastName: "Traveler",
              bringingGuest: true,
              airport: "CLE",
              tsaPrecheck: true,
              passportNumber: "123456789",
              passportIssueDate: primaryDate,
              passportExpiration: "2030-08-12",
              guest: {
                firstName: "Jamie",
                lastName: "Guest",
                airport: "ORD",
                tsaPrecheck: false,
                passportNumber: "987654321",
                passportIssueDate: guestDate,
                passportExpiration: "2031-05-18",
              },
            },
          ],
        },
      });

      const headers = screen.getAllByRole("columnheader");

      const issueDateHeader = screen.getByRole("columnheader", {
        name: "Passport Issue Date",
      });

      const issueDateIndex = headers.indexOf(issueDateHeader);

      expect(issueDateIndex).toBeGreaterThan(0);
      expect(headers[issueDateIndex - 1]).toHaveTextContent("Passport Number");
      expect(headers[issueDateIndex + 1]).toHaveTextContent(
        "Passport Expiration",
      );

      const primaryRow = screen
        .getByRole("cell", { name: "Alex" })
        .closest("tr");

      const guestRow = screen
        .getByRole("cell", { name: "Jamie" })
        .closest("tr");

      const primaryCells = within(primaryRow).getAllByRole("cell");
      const guestCells = within(guestRow).getAllByRole("cell");

      expect(primaryCells).toHaveLength(headers.length);
      expect(guestCells).toHaveLength(headers.length);

      expect(primaryCells[issueDateIndex]).toHaveTextContent(expectedPrimary);
      expect(guestCells[issueDateIndex]).toHaveTextContent(expectedGuest);

      expect(primaryCells[issueDateIndex + 1]).toHaveTextContent("2030-08-12");
      expect(guestCells[issueDateIndex + 1]).toHaveTextContent("2031-05-18");
    },
  );

  test("excludes inactive travelers from flight booking", () => {
    renderFlightBookingReport({
      registrationsByTrip: {
        1: [
          {
            travelerNumber: "1001",
            firstName: "Alex",
            lastName: "Traveler",
            isActive: true,
            airport: "CLE",
          },
          {
            travelerNumber: "1002",
            firstName: "Inactive",
            lastName: "Traveler",
            isActive: false,
            airport: "ORD",
          },
          {
            travelerNumber: "1003",
            firstName: "Legacy",
            lastName: "Traveler",
            airport: "MCO",
          },
        ],
      },
    });

    expect(screen.getByRole("cell", { name: "Alex" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Legacy" })).toBeInTheDocument();

    expect(
      screen.queryByRole("cell", { name: "Inactive" }),
    ).not.toBeInTheDocument();

    expect(screen.queryByRole("cell", { name: "ORD" })).not.toBeInTheDocument();

    expect(
      screen.getByText("2 travelers requiring flight booking"),
    ).toBeInTheDocument();
  });
});
