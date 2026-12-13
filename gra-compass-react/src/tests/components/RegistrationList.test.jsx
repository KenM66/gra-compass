import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test } from "vitest";
import RegistrationList from "../../components/RegistrationList";

const registrations = [
  {
    travelerNumber: 101,
    firstName: "John",
    lastName: "Smith",
    email: "john@example.com",
    bringingGuest: false,
  },
  {
    travelerNumber: 202,
    firstName: "Maria",
    lastName: "Garcia",
    email: "maria@example.com",
    bringingGuest: true,
  },
];

const mixedRegistrations = [
  {
    ...registrations[0],
    isActive: false,
  },
  {
    ...registrations[1],
    isActive: true,
  },
  {
    travelerNumber: 303,
    firstName: "Robert",
    lastName: "Smith",
    email: "robert@example.com",
    bringingGuest: false,
  },
  {
    travelerNumber: 404,
    firstName: "James",
    lastName: "Smith",
    email: "james@example.com",
    bringingGuest: false,
    isActive: false,
  },
  {
    travelerNumber: 505,
    firstName: "Susan",
    lastName: "Smith",
    email: "susan@example.com",
    bringingGuest: false,
    isActive: true,
  },
];

const getDisplayedTravelerNumbers = () =>
  screen
    .getAllByRole("button")
    .map((card) => card.textContent.match(/Traveler #(\d+)/)?.[1]);

const renderRegistrationList = (testRegistrations = registrations) => {
  return render(
    <MemoryRouter>
      <RegistrationList tripId="1" registrations={testRegistrations} />
    </MemoryRouter>,
  );
};
describe("RegistrationList", () => {
  test("displays inactive registrations after all active registrations", () => {
    renderRegistrationList(mixedRegistrations);

    expect(getDisplayedTravelerNumbers()).toEqual([
      "202",
      "303",
      "505",
      "101",
      "404",
    ]);
  });

  test("displays deactivated labels only on inactive registrations", () => {
    renderRegistrationList(mixedRegistrations);

    expect(screen.getAllByText("Deactivated")).toHaveLength(2);
  });

  test("preserves active-first ordering when searching", async () => {
    const user = userEvent.setup();

    renderRegistrationList(mixedRegistrations);

    await user.type(
      screen.getByPlaceholderText("Search traveler #, name, or email..."),
      "Smith",
    );

    expect(getDisplayedTravelerNumbers()).toEqual(["303", "505", "101", "404"]);
  });

  test("does not modify the original registration array", () => {
    const originalOrder = mixedRegistrations.map(
      (registration) => registration.travelerNumber,
    );

    renderRegistrationList(mixedRegistrations);

    expect(
      mixedRegistrations.map((registration) => registration.travelerNumber),
    ).toEqual(originalOrder);
  });

  test("restores active ordering when a traveler is reactivated", () => {
    const { rerender } = renderRegistrationList(mixedRegistrations);

    const updatedRegistrations = mixedRegistrations.map((registration) =>
      registration.travelerNumber === 101
        ? { ...registration, isActive: true }
        : registration,
    );

    rerender(
      <MemoryRouter>
        <RegistrationList tripId="1" registrations={updatedRegistrations} />
      </MemoryRouter>,
    );

    expect(getDisplayedTravelerNumbers()).toEqual([
      "101",
      "202",
      "303",
      "505",
      "404",
    ]);

    expect(screen.getAllByText("Deactivated")).toHaveLength(1);
  });
  test("displays all registrations before a search is entered", () => {
    renderRegistrationList();

    expect(screen.getByText("John Smith")).toBeInTheDocument();
    expect(screen.getByText("Maria Garcia")).toBeInTheDocument();
  });
  test("filters registrations by name regardless of case", async () => {
    const user = userEvent.setup();

    renderRegistrationList();

    const searchInput = screen.getByPlaceholderText(
      "Search traveler #, name, or email...",
    );

    await user.type(searchInput, "mArIa");

    expect(screen.getByText("Maria Garcia")).toBeInTheDocument();
    expect(screen.queryByText("John Smith")).not.toBeInTheDocument();
  });
  test("filters registrations by traveler number", async () => {
    const user = userEvent.setup();

    renderRegistrationList();

    const searchInput = screen.getByPlaceholderText(
      "Search traveler #, name, or email...",
    );

    await user.type(searchInput, "202");

    expect(screen.getByText("Maria Garcia")).toBeInTheDocument();
    expect(screen.queryByText("John Smith")).not.toBeInTheDocument();
  });
  test("filters registrations by email regardless of case", async () => {
    const user = userEvent.setup();

    renderRegistrationList();

    const searchInput = screen.getByPlaceholderText(
      "Search traveler #, name, or email...",
    );

    await user.type(searchInput, "JOHN@EXAMPLE.COM");

    expect(screen.getByText("John Smith")).toBeInTheDocument();
    expect(screen.queryByText("Maria Garcia")).not.toBeInTheDocument();
  });
  test("shows a no registrations message when the search has no matches", async () => {
    const user = userEvent.setup();

    renderRegistrationList();

    const searchInput = screen.getByPlaceholderText(
      "Search traveler #, name, or email...",
    );

    await user.type(searchInput, "Nobody Exists");

    expect(screen.getByText("No registrations found.")).toBeInTheDocument();
    expect(screen.queryByText("John Smith")).not.toBeInTheDocument();
    expect(screen.queryByText("Maria Garcia")).not.toBeInTheDocument();
  });
});
