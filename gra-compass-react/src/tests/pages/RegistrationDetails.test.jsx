import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import RegistrationDetails from "../../pages/RegistrationDetails";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import registrationsReducer from "../../store/registrationsSlice";
import activitiesReducer from "../../store/activitiesSlice";
import tripsReducer from "../../store/tripsSlice";

const registration = {
  travelerNumber: 1047,
  firstName: "Robert",
  lastName: "Henderson",
  email: "robert@example.com",
  phone: "216-555-0142",
  dateOfBirth: "1987-06-14",
  address: {
    street: "123 Main Street",
    city: "Cleveland",
    state: "OH",
    zipCode: "44113",
  },
  airport: "CLE",
  tsaPrecheck: true,
  passportNumber: "123456789",
  passportExpiration: "2030-08-12",
  sex: "Male",
  bringingGuest: true,
  guest: {
    firstName: "Amanda",
    lastName: "Henderson",
    email: "amanda@example.com",
  },
  emergencyContact: {
    name: "Robert Henderson",
    relationship: "Father",
    phone: "216-555-0198",
  },
  accessibility: "None",
  dietaryRequirements: "Vegetarian",
  activities: [
    {
      activityId: 1,
      type: "Excursion",
      name: "Catamaran & Snorkeling",
      sessionId: 101,
    },
    {
      activityId: 4,
      type: "Spa",
      name: "Massage Appointment",
      sessionId: 401,
    },
  ],
};

const activities = [
  {
    id: 1,
    type: "Excursion",
    name: "Catamaran & Snorkeling",
    sessions: [
      {
        id: 101,
        date: "2027-03-09",
        time: "10:00:00",
        maxCapacity: 25,
        reservedCount: 1,
        active: true,
      },
      {
        id: 102,
        date: "2027-03-09",
        time: "14:00:00",
        maxCapacity: 25,
        reservedCount: 0,
        active: true,
      },
    ],
  },
  {
    id: 2,
    type: "Excursion",
    name: "Island Jeep Tour",
    sessions: [
      {
        id: 201,
        date: "2027-03-10",
        time: "09:00:00",
        maxCapacity: 12,
        reservedCount: 0,
        active: true,
      },
    ],
  },
  {
    id: 3,
    type: "Dining",
    name: "Sunset Dinner",
    sessions: [
      {
        id: 301,
        date: "2027-03-11",
        time: "18:30:00",
        maxCapacity: 20,
        reservedCount: 0,
        active: false,
      },
    ],
  },
  {
    id: 4,
    type: "Spa",
    name: "Massage Appointment",
    sessions: [
      {
        id: 401,
        date: "2027-03-12",
        time: "11:00:00",
        maxCapacity: 10,
        reservedCount: 1,
        active: true,
      },
    ],
  },
];
const eligibleRegistration = {
  ...registration,
  isActive: true,
  bringingGuest: false,
  guest: null,
  activities: [],
};

const inactiveRegistration = {
  ...eligibleRegistration,
  isActive: false,
};

const getActivationToggle = () =>
  screen.getByRole("switch", {
    name: "Active Traveler",
  });

const registrationApiUrl =
  "http://localhost:8080/api/trips/1/registrations/1047";

const tripsApiUrl = "http://localhost:8080/api/trips";
const registrationsByTrip = {
  1: [registration],
};

const renderRegistrationDetails = (
  testRegistrationsByTrip = registrationsByTrip,
  testActivities = activities,
) => {
  const store = configureStore({
    reducer: {
      registrations: registrationsReducer,
      activities: activitiesReducer,
      trips: tripsReducer,
    },
    preloadedState: {
      registrations: {
        byTrip: testRegistrationsByTrip,
        status: "idle",
        error: null,
      },
      activities: {
        byTrip: {
          1: testActivities,
        },
        status: "idle",
        error: null,
      },
      trips: {
        items: [],
        status: "idle",
        error: null,
      },
    },
  });

  vi.stubGlobal(
    "fetch",
    vi.fn(async (url) => {
      if (url === "http://localhost:8080/api/trips/1/activities") {
        return {
          ok: true,
          json: async () => testActivities,
        };
      }

      if (url === "http://localhost:8080/api/trips/1/registrations") {
        return {
          ok: true,
          json: async () => testRegistrationsByTrip[1] || [],
        };
      }

      throw new Error(`Unexpected API request: ${url}`);
    }),
  );

  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={["/trips/1/registrations/1047"]}>
        <Routes>
          <Route
            path="/trips/:tripId/registrations/:id"
            element={<RegistrationDetails />}
          />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );

  return store;
};
describe("RegistrationDetails", () => {
  describe("registration activation", () => {
    test("disables adding a guest to an inactive registration", async () => {
      const user = userEvent.setup();

      renderRegistrationDetails({
        1: [inactiveRegistration],
      });

      const guestToggle = screen.getByRole("button", {
        name: "No",
      });

      expect(guestToggle).toBeDisabled();

      await user.click(guestToggle);

      expect(globalThis.fetch).toHaveBeenCalledTimes(2);
    });

    test("allows adding a guest to an active registration", () => {
      renderRegistrationDetails({
        1: [eligibleRegistration],
      });

      expect(screen.getByRole("button", { name: "No" })).toBeEnabled();
    });

    test("disables editing trip selections for an inactive traveler without reservations", () => {
      renderRegistrationDetails({
        1: [inactiveRegistration],
      });

      const editButtons = screen.getAllByRole("button", {
        name: "Edit",
      });

      expect(editButtons[5]).toBeDisabled();
    });

    test("allows editing trip selections for an active traveler", () => {
      renderRegistrationDetails({
        1: [eligibleRegistration],
      });

      expect(screen.getAllByRole("button", { name: "Edit" })[5]).toBeEnabled();
    });

    test("allows inactive travelers to edit ordinary registration information", () => {
      renderRegistrationDetails({
        1: [inactiveRegistration],
      });

      const editButtons = screen.getAllByRole("button", {
        name: "Edit",
      });

      editButtons.slice(0, 5).forEach((button) => {
        expect(button).toBeEnabled();
      });
    });

    test("allows cancellation but not new reservations for an inactive traveler with existing selections", async () => {
      const user = userEvent.setup();

      renderRegistrationDetails({
        1: [
          {
            ...inactiveRegistration,
            activities: registration.activities,
          },
        ],
      });

      const editButton = screen.getAllByRole("button", {
        name: "Edit",
      })[5];

      expect(editButton).toBeEnabled();

      await user.click(editButton);

      const checkboxes = screen.getAllByRole("checkbox");

      expect(checkboxes).toHaveLength(5);

      checkboxes.forEach((checkbox) => {
        if (checkbox.checked) {
          expect(checkbox).toBeEnabled();
        } else {
          expect(checkbox).toBeDisabled();
        }
      });

      const reservedCheckbox = checkboxes.find((checkbox) => checkbox.checked);

      await user.click(reservedCheckbox);

      expect(reservedCheckbox).not.toBeChecked();
    });
    test("renders the activation panel immediately after trip selections", () => {
      renderRegistrationDetails();

      const tripSelectionsPanel = screen
        .getByRole("heading", { name: "Trip Selections" })
        .closest("section");

      const activationPanel = screen
        .getByRole("heading", { name: "Registration Status" })
        .closest("section");

      expect(tripSelectionsPanel.nextElementSibling).toBe(activationPanel);

      expect(getActivationToggle()).toHaveAttribute("aria-checked", "true");
    });

    test("deactivates a traveler and refreshes trip totals", async () => {
      const user = userEvent.setup();

      const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);

      try {
        const store = renderRegistrationDetails({
          1: [eligibleRegistration],
        });

        globalThis.fetch
          .mockResolvedValueOnce({
            ok: true,
            json: async () => inactiveRegistration,
          })
          .mockResolvedValueOnce({
            ok: true,
            json: async () => [],
          });

        await user.click(getActivationToggle());

        await waitFor(() => {
          expect(getActivationToggle()).toHaveAttribute(
            "aria-checked",
            "false",
          );

          expect(store.getState().registrations.byTrip[1][0]).toEqual(
            inactiveRegistration,
          );

          expect(globalThis.fetch).toHaveBeenCalledWith(tripsApiUrl);

          expect(store.getState().trips.status).toBe("succeeded");
        });

        expect(globalThis.fetch).toHaveBeenCalledWith(
          `${registrationApiUrl}/deactivate`,
          { method: "PUT" },
        );

        expect(confirmSpy).toHaveBeenCalledTimes(1);
      } finally {
        confirmSpy.mockRestore();
      }
    });

    test("reactivates a traveler and refreshes trip totals", async () => {
      const user = userEvent.setup();

      const store = renderRegistrationDetails({
        1: [inactiveRegistration],
      });

      globalThis.fetch
        .mockResolvedValueOnce({
          ok: true,
          json: async () => eligibleRegistration,
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => [],
        });

      await user.click(getActivationToggle());

      await waitFor(() => {
        expect(getActivationToggle()).toHaveAttribute("aria-checked", "true");

        expect(store.getState().registrations.byTrip[1][0]).toEqual(
          eligibleRegistration,
        );

        expect(globalThis.fetch).toHaveBeenCalledWith(tripsApiUrl);

        expect(store.getState().trips.status).toBe("succeeded");
      });

      expect(globalThis.fetch).toHaveBeenCalledWith(
        `${registrationApiUrl}/reactivate`,
        { method: "PUT" },
      );
    });

    test("does not submit deactivation when confirmation is cancelled", async () => {
      const user = userEvent.setup();

      const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);

      try {
        const store = renderRegistrationDetails({
          1: [eligibleRegistration],
        });

        await user.click(getActivationToggle());

        expect(confirmSpy).toHaveBeenCalledTimes(1);

        expect(globalThis.fetch).toHaveBeenCalledTimes(2);

        expect(store.getState().registrations.byTrip[1][0]).toEqual(
          eligibleRegistration,
        );
      } finally {
        confirmSpy.mockRestore();
      }
    });

    test("displays a deactivation error without changing status", async () => {
      const user = userEvent.setup();

      const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);

      try {
        const store = renderRegistrationDetails({
          1: [eligibleRegistration],
        });

        const message = "Registration changed concurrently. Please retry.";

        globalThis.fetch.mockResolvedValueOnce({
          ok: false,
          status: 409,
          json: async () => ({ message }),
        });

        await user.click(getActivationToggle());

        expect(await screen.findByRole("alert")).toHaveTextContent(message);

        expect(getActivationToggle()).toHaveAttribute("aria-checked", "true");

        expect(getActivationToggle()).toBeEnabled();

        expect(store.getState().registrations.byTrip[1][0]).toEqual(
          eligibleRegistration,
        );

        expect(globalThis.fetch).not.toHaveBeenCalledWith(tripsApiUrl);
      } finally {
        confirmSpy.mockRestore();
      }
    });

    test("preserves successful deactivation when trip refresh fails", async () => {
      const user = userEvent.setup();

      const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);

      try {
        const store = renderRegistrationDetails({
          1: [eligibleRegistration],
        });

        globalThis.fetch
          .mockResolvedValueOnce({
            ok: true,
            json: async () => inactiveRegistration,
          })
          .mockResolvedValueOnce({
            ok: false,
            status: 500,
          });

        await user.click(getActivationToggle());

        await waitFor(() => {
          expect(store.getState().trips.status).toBe("failed");

          expect(getActivationToggle()).toBeEnabled();

          expect(getActivationToggle()).toHaveAttribute(
            "aria-checked",
            "false",
          );
        });

        expect(store.getState().registrations.byTrip[1][0]).toEqual(
          inactiveRegistration,
        );

        expect(screen.getByRole("alert")).toHaveTextContent(
          "Registration status updated, but trip totals could not be refreshed.",
        );
      } finally {
        confirmSpy.mockRestore();
      }
    });

    test("prevents duplicate activation requests while submitting", async () => {
      const user = userEvent.setup();

      renderRegistrationDetails({
        1: [inactiveRegistration],
      });

      let resolveActivation;

      const pendingActivation = new Promise((resolve) => {
        resolveActivation = resolve;
      });

      globalThis.fetch
        .mockReturnValueOnce(pendingActivation)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => [],
        });

      await user.click(getActivationToggle());

      expect(getActivationToggle()).toBeDisabled();

      expect(getActivationToggle()).toHaveAttribute("aria-checked", "false");

      await user.click(getActivationToggle());

      const mutationCalls = globalThis.fetch.mock.calls.filter(
        ([, options]) => options?.method === "PUT",
      );

      expect(mutationCalls).toHaveLength(1);

      resolveActivation({
        ok: true,
        json: async () => eligibleRegistration,
      });

      await waitFor(() => {
        expect(getActivationToggle()).toBeEnabled();

        expect(getActivationToggle()).toHaveAttribute("aria-checked", "true");
      });
    });
  });
  test("provides a sex dropdown and saves the selected sex and date of birth", async () => {
    const user = userEvent.setup();
    const store = renderRegistrationDetails();

    await user.click(screen.getAllByRole("button", { name: "Edit" })[0]);

    const sexSelect = screen.getByRole("combobox", { name: "Sex" });
    const dateInput = screen.getByLabelText("Date of Birth");

    expect(sexSelect).toHaveValue("Male");

    expect(Array.from(sexSelect.options).map((option) => option.value)).toEqual(
      ["", "Male", "Female"],
    );

    expect(dateInput).toHaveAttribute("type", "date");
    expect(dateInput).toHaveValue("1987-06-14");

    await user.selectOptions(sexSelect, "Female");

    fireEvent.change(dateInput, {
      target: { value: "1990-04-25" },
    });

    expect(sexSelect).toHaveValue("Female");
    expect(dateInput).toHaveValue("1990-04-25");

    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        ...registration,
        sex: "Female",
        dateOfBirth: "1990-04-25",
      }),
    });

    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(screen.getByText("04/25/1990")).toBeInTheDocument();
      expect(screen.getByText("Female")).toBeInTheDocument();
    });

    const putCall = globalThis.fetch.mock.calls.find(
      ([, options]) => options?.method === "PUT",
    );

    const requestBody = JSON.parse(putCall[1].body);

    expect(requestBody.sex).toBe("Female");
    expect(requestBody.dateOfBirth).toBe("1990-04-25");
    expect(requestBody.guest).toEqual(registration.guest);
    expect(requestBody.activities).toEqual(registration.activities);

    expect(store.getState().registrations.byTrip[1][0].dateOfBirth).toBe(
      "1990-04-25",
    );
  });

  test("provides a passport expiration date input and saves an ISO date", async () => {
    const user = userEvent.setup();

    renderRegistrationDetails();

    await user.click(screen.getAllByRole("button", { name: "Edit" })[1]);

    const dateInput = screen.getByLabelText("Passport Expiration");

    expect(dateInput).toHaveAttribute("type", "date");
    expect(dateInput).toHaveValue("2030-08-12");

    fireEvent.change(dateInput, {
      target: { value: "2035-10-21" },
    });

    expect(dateInput).toHaveValue("2035-10-21");

    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        ...registration,
        passportExpiration: "2035-10-21",
      }),
    });

    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(screen.getByText("10/21/2035")).toBeInTheDocument();
    });

    const putCall = globalThis.fetch.mock.calls.find(
      ([, options]) => options?.method === "PUT",
    );

    const requestBody = JSON.parse(putCall[1].body);

    expect(requestBody.passportExpiration).toBe("2035-10-21");
    expect(requestBody.dateOfBirth).toBe("1987-06-14");
  });

  test("preserves an existing legacy sex value when saving personal information", async () => {
    const user = userEvent.setup();

    const legacyRegistration = {
      ...registration,
      sex: "Unspecified",
    };

    renderRegistrationDetails({ 1: [legacyRegistration] });

    await user.click(screen.getAllByRole("button", { name: "Edit" })[0]);

    const sexSelect = screen.getByRole("combobox", { name: "Sex" });

    expect(sexSelect).toHaveValue("Unspecified");

    expect(Array.from(sexSelect.options).map((option) => option.value)).toEqual(
      ["", "Unspecified", "Male", "Female"],
    );

    const firstNameInput = screen.getByDisplayValue("Robert");

    await user.clear(firstNameInput);
    await user.type(firstNameInput, "Bob");

    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        ...legacyRegistration,
        firstName: "Bob",
      }),
    });

    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(screen.getByText("Unspecified")).toBeInTheDocument();
    });

    const putCall = globalThis.fetch.mock.calls.find(
      ([, options]) => options?.method === "PUT",
    );

    const requestBody = JSON.parse(putCall[1].body);

    expect(requestBody.sex).toBe("Unspecified");
    expect(requestBody.firstName).toBe("Bob");
  });
  test("displays the correct traveler from the URL", () => {
    renderRegistrationDetails();

    expect(screen.getByText("Traveler #1047")).toBeInTheDocument();

    expect(
      screen.getByRole("heading", {
        name: "Robert Henderson",
      }),
    ).toBeInTheDocument();

    expect(screen.getAllByText("robert@example.com")).toHaveLength(2);
    expect(screen.getByText("06/14/1987")).toBeInTheDocument();
    expect(screen.getByText("08/12/2030")).toBeInTheDocument();
  });
  test("allows personal information to be edited and saved", async () => {
    const user = userEvent.setup();

    renderRegistrationDetails();

    const editButtons = screen.getAllByRole("button", {
      name: "Edit",
    });

    await user.click(editButtons[0]);

    const firstNameInput = screen.getByDisplayValue("Robert");
    const emailInput = screen.getByDisplayValue("robert@example.com");

    await user.clear(firstNameInput);
    await user.type(firstNameInput, "Bob");

    await user.clear(emailInput);
    await user.type(emailInput, "bob@example.com");

    const updatedRegistration = {
      ...registration,
      firstName: "Bob",
      email: "bob@example.com",
    };

    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => updatedRegistration,
    });

    await user.click(
      screen.getByRole("button", {
        name: "Save",
      }),
    );

    expect(globalThis.fetch).toHaveBeenLastCalledWith(
      "http://localhost:8080/api/trips/1/registrations/1047",
      expect.objectContaining({
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
      }),
    );

    const request = globalThis.fetch.mock.calls.at(-1)[1];
    const requestBody = JSON.parse(request.body);

    expect(requestBody.firstName).toBe("Bob");
    expect(requestBody.email).toBe("bob@example.com");
    expect(requestBody.lastName).toBe("Henderson");
    expect(requestBody.travelerNumber).toBe(1047);
  });
  test("cancels personal information changes without saving them", async () => {
    const user = userEvent.setup();

    renderRegistrationDetails();

    const editButtons = screen.getAllByRole("button", {
      name: "Edit",
    });

    await user.click(editButtons[0]);

    const firstNameInput = screen.getByDisplayValue("Robert");

    await user.clear(firstNameInput);
    await user.type(firstNameInput, "Bob");

    expect(screen.getByDisplayValue("Bob")).toBeInTheDocument();

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Sex" }),
      "Female",
    );

    fireEvent.change(screen.getByLabelText("Date of Birth"), {
      target: { value: "1990-04-25" },
    });

    await user.click(
      screen.getByRole("button", {
        name: "Cancel",
      }),
    );

    expect(globalThis.fetch).toHaveBeenCalledTimes(2);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      "http://localhost:8080/api/trips/1/registrations",
    );
    expect(globalThis.fetch).toHaveBeenCalledWith(
      "http://localhost:8080/api/trips/1/activities",
    );

    expect(screen.queryByDisplayValue("Bob")).not.toBeInTheDocument();

    expect(
      screen.getByRole("heading", {
        name: "Robert Henderson",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Male")).toBeInTheDocument();
    expect(screen.getByText("06/14/1987")).toBeInTheDocument();

    await user.click(screen.getAllByRole("button", { name: "Edit" })[0]);

    expect(screen.getByRole("combobox", { name: "Sex" })).toHaveValue("Male");

    expect(screen.getByLabelText("Date of Birth")).toHaveValue("1987-06-14");
  });
  test("converts the departure airport to uppercase while editing", async () => {
    const user = userEvent.setup();

    renderRegistrationDetails();

    const editButtons = screen.getAllByRole("button", {
      name: "Edit",
    });

    await user.click(editButtons[1]);

    const airportInput = screen.getByDisplayValue("CLE");

    await user.clear(airportInput);
    await user.type(airportInput, "lax");

    expect(airportInput).toHaveValue("LAX");
  });
  test("toggles TSA PreCheck and saves the updated travel information", async () => {
    const user = userEvent.setup();

    renderRegistrationDetails();

    const editButtons = screen.getAllByRole("button", {
      name: "Edit",
    });

    await user.click(editButtons[1]);

    const yesButtons = screen.getAllByRole("button", {
      name: "Yes",
    });

    const tsaButton = yesButtons[0];

    await user.click(tsaButton);

    expect(
      screen.getByRole("button", {
        name: "No",
      }),
    ).toBeInTheDocument();

    const updatedRegistration = {
      ...registration,
      tsaPrecheck: false,
    };

    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => updatedRegistration,
    });

    await user.click(
      screen.getByRole("button", {
        name: "Save",
      }),
    );

    expect(globalThis.fetch).toHaveBeenLastCalledWith(
      "http://localhost:8080/api/trips/1/registrations/1047",
      expect.objectContaining({
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
      }),
    );

    const request = globalThis.fetch.mock.calls.at(-1)[1];
    const requestBody = JSON.parse(request.body);

    expect(requestBody.airport).toBe("CLE");
    expect(requestBody.tsaPrecheck).toBe(false);
    expect(requestBody.travelerNumber).toBe(1047);

    expect(requestBody).not.toHaveProperty("departureAirport");
    expect(requestBody).not.toHaveProperty("passportIssuingCountry");
    expect(requestBody).not.toHaveProperty("nationality");
    expect(requestBody).not.toHaveProperty("citizenship");
  });
  test("keeps the guest when guest removal is cancelled", async () => {
    const user = userEvent.setup();

    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);

    renderRegistrationDetails();

    expect(screen.getByText("Amanda Henderson")).toBeInTheDocument();
    expect(screen.getByText("amanda@example.com")).toBeInTheDocument();

    const yesButtons = screen.getAllByRole("button", {
      name: "Yes",
    });

    const guestToggle = yesButtons[0];

    await user.click(guestToggle);

    expect(confirmSpy).toHaveBeenCalledTimes(1);

    expect(globalThis.fetch).toHaveBeenCalledTimes(2);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      "http://localhost:8080/api/trips/1/registrations",
    );
    expect(globalThis.fetch).toHaveBeenCalledWith(
      "http://localhost:8080/api/trips/1/activities",
    );

    expect(screen.getByText("Amanda Henderson")).toBeInTheDocument();

    confirmSpy.mockRestore();
  });
  test("removes the guest when guest removal is confirmed", async () => {
    const user = userEvent.setup();

    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);

    renderRegistrationDetails();

    const updatedRegistration = {
      ...registration,
      bringingGuest: false,
      guest: null,
    };

    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => updatedRegistration,
    });

    const guestToggle = screen.getByRole("button", {
      name: "Yes",
    });

    await user.click(guestToggle);

    expect(confirmSpy).toHaveBeenCalledTimes(1);

    expect(globalThis.fetch).toHaveBeenLastCalledWith(
      "http://localhost:8080/api/trips/1/registrations/1047",
      expect.objectContaining({
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
      }),
    );

    const request = globalThis.fetch.mock.calls.at(-1)[1];
    const requestBody = JSON.parse(request.body);

    expect(requestBody.bringingGuest).toBe(false);
    expect(requestBody.guest).toBeNull();
    expect(requestBody.travelerNumber).toBe(1047);

    confirmSpy.mockRestore();
  });
  test("adds a blank guest when the traveler is not bringing a guest", async () => {
    const user = userEvent.setup();

    const registrationWithoutGuest = {
      ...registration,
      bringingGuest: false,
      guest: null,
    };

    const testRegistrationsByTrip = {
      1: [registrationWithoutGuest],
    };

    renderRegistrationDetails(testRegistrationsByTrip);

    const blankGuest = {
      firstName: "",
      preferredName: "",
      lastName: "",
      sex: "",
      email: "",
      phone: "",
      dateOfBirth: "",
      passportNumber: "",
      passportIssueDate: "",
      passportExpiration: "",
      accessibility: "",
      dietaryRequirements: "",
    };

    const updatedRegistration = {
      ...registrationWithoutGuest,
      bringingGuest: true,
      guest: blankGuest,
    };

    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => updatedRegistration,
    });

    const guestToggle = screen.getByRole("button", {
      name: "No",
    });

    await user.click(guestToggle);

    expect(globalThis.fetch).toHaveBeenLastCalledWith(
      "http://localhost:8080/api/trips/1/registrations/1047",
      expect.objectContaining({
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
      }),
    );

    const request = globalThis.fetch.mock.calls.at(-1)[1];
    const requestBody = JSON.parse(request.body);

    expect(requestBody.bringingGuest).toBe(true);
    expect(requestBody.guest).toEqual(blankGuest);
    expect(requestBody.travelerNumber).toBe(1047);
  });
  test("allows multiple sessions of the same activity to be reserved", async () => {
    const user = userEvent.setup();

    const store = renderRegistrationDetails();

    const editButtons = screen.getAllByRole("button", {
      name: "Edit",
    });

    await user.click(editButtons[5]);

    const morningSession = screen.getByRole("checkbox", {
      name: /Tuesday, March 9.*10:00 AM/i,
    });

    const afternoonSession = screen.getByRole("checkbox", {
      name: /Tuesday, March 9.*2:00 PM/i,
    });

    expect(morningSession).toBeChecked();
    expect(afternoonSession).not.toBeChecked();

    await user.click(afternoonSession);

    expect(morningSession).toBeChecked();
    expect(afternoonSession).toBeChecked();

    const additionalSelection = {
      activityId: 1,
      type: "Excursion",
      name: "Catamaran & Snorkeling",
      sessionId: 102,
    };

    const updatedRegistration = {
      ...registration,
      activities: [...registration.activities, additionalSelection],
    };

    const updatedActivities = activities.map((activity) => ({
      ...activity,
      sessions: activity.sessions.map((session) =>
        activity.id === 1 && session.id === 102
          ? {
              ...session,
              reservedCount: session.reservedCount + 1,
            }
          : session,
      ),
    }));

    globalThis.fetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => updatedRegistration,
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => updatedActivities,
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [updatedRegistration],
      });

    await user.click(
      screen.getByRole("button", {
        name: "Save",
      }),
    );

    await waitFor(() => {
      const savedRegistration = store.getState().registrations.byTrip[1][0];

      expect(savedRegistration.activities).toEqual(
        updatedRegistration.activities,
      );

      expect(savedRegistration.guest).toEqual(registration.guest);

      expect(store.getState().activities.byTrip[1]).toEqual(updatedActivities);

      expect(screen.getAllByText("Catamaran & Snorkeling")).toHaveLength(2);

      expect(globalThis.fetch).toHaveBeenLastCalledWith(
        "http://localhost:8080/api/trips/1/registrations",
      );
    });

    const mutationCalls = globalThis.fetch.mock.calls.filter(
      ([, options]) =>
        options?.method === "PUT" || options?.method === "DELETE",
    );

    expect(mutationCalls).toEqual([
      [
        "http://localhost:8080/api/trips/1/registrations/1047/activities/1/sessions/102",
        { method: "PUT" },
      ],
    ]);
  });
  test("adds a trip selection with its selected session", async () => {
    const user = userEvent.setup();

    const store = renderRegistrationDetails();

    const editButtons = screen.getAllByRole("button", {
      name: "Edit",
    });

    await user.click(editButtons[5]);

    const jeepTourSession = screen.getByRole("checkbox", {
      name: /Wednesday, March 10.*9:00 AM/i,
    });

    await user.click(jeepTourSession);

    const jeepTour = {
      activityId: 2,
      type: "Excursion",
      name: "Island Jeep Tour",
      sessionId: 201,
    };

    const updatedRegistration = {
      ...registration,
      activities: [...registration.activities, jeepTour],
    };

    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => updatedRegistration,
    });

    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => activities,
    });

    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [updatedRegistration],
    });

    await user.click(
      screen.getByRole("button", {
        name: "Save",
      }),
    );

    expect(globalThis.fetch).toHaveBeenCalledWith(
      "http://localhost:8080/api/trips/1/registrations/1047/activities/2/sessions/201",
      {
        method: "PUT",
      },
    );

    expect(
      store.getState().registrations.byTrip[1][0].activities,
    ).toContainEqual(jeepTour);

    expect(screen.getByText("Island Jeep Tour")).toBeInTheDocument();
  });

  test("disables trip selection controls while a reservation is saving", async () => {
    const user = userEvent.setup();

    const store = renderRegistrationDetails();

    const editButtons = screen.getAllByRole("button", {
      name: "Edit",
    });

    await user.click(editButtons[5]);

    const jeepTourSession = screen.getByRole("checkbox", {
      name: /Wednesday, March 10.*9:00 AM/i,
    });

    await user.click(jeepTourSession);

    const jeepTour = {
      activityId: 2,
      type: "Excursion",
      name: "Island Jeep Tour",
      sessionId: 201,
    };

    const updatedRegistration = {
      ...registration,
      activities: [...registration.activities, jeepTour],
    };

    const updatedActivities = activities.map((activity) => ({
      ...activity,
      sessions: activity.sessions.map((session) =>
        activity.id === 2 && session.id === 201
          ? {
              ...session,
              reservedCount: session.reservedCount + 1,
            }
          : session,
      ),
    }));

    let resolveReservation;

    const pendingReservation = new Promise((resolve) => {
      resolveReservation = resolve;
    });

    globalThis.fetch
      .mockReturnValueOnce(pendingReservation)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => updatedActivities,
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [updatedRegistration],
      });

    await user.click(
      screen.getByRole("button", {
        name: "Save",
      }),
    );

    const savingButton = screen.getByRole("button", {
      name: "Saving...",
    });

    const cancelButton = screen.getByRole("button", {
      name: "Cancel",
    });

    expect(savingButton).toBeDisabled();
    expect(cancelButton).toBeDisabled();

    const sessionCheckboxes = screen.getAllByRole("checkbox");

    expect(sessionCheckboxes).toHaveLength(5);

    sessionCheckboxes.forEach((checkbox) => {
      expect(checkbox).toBeDisabled();
    });

    await user.click(savingButton);
    await user.click(cancelButton);
    await user.click(jeepTourSession);

    expect(jeepTourSession).toBeChecked();

    const mutationCalls = globalThis.fetch.mock.calls.filter(
      ([, options]) =>
        options?.method === "PUT" || options?.method === "DELETE",
    );

    expect(mutationCalls).toEqual([
      [
        "http://localhost:8080/api/trips/1/registrations/1047/activities/2/sessions/201",
        { method: "PUT" },
      ],
    ]);

    resolveReservation({
      ok: true,
      json: async () => updatedRegistration,
    });

    await waitFor(() => {
      expect(
        screen.queryByRole("button", {
          name: "Saving...",
        }),
      ).not.toBeInTheDocument();

      expect(
        store.getState().registrations.byTrip[1][0].activities,
      ).toContainEqual(jeepTour);

      expect(store.getState().activities.byTrip[1]).toEqual(updatedActivities);

      expect(
        screen.getAllByRole("button", {
          name: "Edit",
        })[5],
      ).toBeEnabled();

      expect(globalThis.fetch).toHaveBeenLastCalledWith(
        "http://localhost:8080/api/trips/1/registrations",
      );
    });
  });
  test("recovers when a traveler activity reservation fails", async () => {
    const user = userEvent.setup();

    const store = renderRegistrationDetails();

    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});

    try {
      const editButtons = screen.getAllByRole("button", {
        name: "Edit",
      });

      await user.click(editButtons[5]);

      const jeepTourSession = screen.getByRole("checkbox", {
        name: /Wednesday, March 10.*9:00 AM/i,
      });

      await user.click(jeepTourSession);

      const updatedActivities = activities.map((activity) => ({
        ...activity,
        sessions: activity.sessions.map((session) =>
          activity.id === 2 && session.id === 201
            ? {
                ...session,
                reservedCount: session.maxCapacity,
              }
            : session,
        ),
      }));

      globalThis.fetch
        .mockResolvedValueOnce({
          ok: false,
          status: 409,
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => updatedActivities,
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => [registration],
        });

      await user.click(
        screen.getByRole("button", {
          name: "Save",
        }),
      );

      await waitFor(() => {
        expect(alertSpy).toHaveBeenCalledWith(
          "Failed to reserve traveler activity (409)",
        );

        expect(
          screen.getByRole("button", {
            name: "Save",
          }),
        ).toBeEnabled();

        expect(
          screen.getByRole("button", {
            name: "Cancel",
          }),
        ).toBeEnabled();

        expect(jeepTourSession).toBeEnabled();
        expect(jeepTourSession).toBeChecked();
        expect(jeepTourSession).toHaveAccessibleName(/Full/i);

        expect(store.getState().activities.byTrip[1]).toEqual(
          updatedActivities,
        );

        expect(store.getState().registrations.byTrip[1][0]).toEqual(
          registration,
        );

        expect(globalThis.fetch).toHaveBeenLastCalledWith(
          "http://localhost:8080/api/trips/1/registrations",
        );
      });

      const mutationCalls = globalThis.fetch.mock.calls.filter(
        ([, options]) =>
          options?.method === "PUT" || options?.method === "DELETE",
      );

      expect(mutationCalls).toEqual([
        [
          "http://localhost:8080/api/trips/1/registrations/1047/activities/2/sessions/201",
          { method: "PUT" },
        ],
      ]);
    } finally {
      alertSpy.mockRestore();
    }
  });

  test("disables an unavailable trip selection session", async () => {
    const user = userEvent.setup();

    renderRegistrationDetails();

    const editButtons = screen.getAllByRole("button", {
      name: "Edit",
    });

    await user.click(editButtons[5]);

    const unavailableSession = screen.getByRole("checkbox", {
      name: /Thursday, March 11.*6:30 PM.*Unavailable/i,
    });

    expect(unavailableSession).toBeDisabled();
  });
  test("disables a trip selection session when it is full", async () => {
    const user = userEvent.setup();

    const fullSessionActivities = activities.map((activity) => ({
      ...activity,
      sessions: activity.sessions.map((session) =>
        activity.id === 2 && session.id === 201
          ? {
              ...session,
              reservedCount: session.maxCapacity,
            }
          : session,
      ),
    }));

    renderRegistrationDetails(registrationsByTrip, fullSessionActivities);

    const editButtons = screen.getAllByRole("button", {
      name: "Edit",
    });

    await user.click(editButtons[5]);

    const fullSession = screen.getByRole("checkbox", {
      name: /Wednesday, March 10.*9:00 AM.*Full/i,
    });

    expect(fullSession).toBeDisabled();
  });
  test("allows the traveler to keep their current session when it is full", async () => {
    const user = userEvent.setup();

    const fullSessionActivities = activities.map((activity) => ({
      ...activity,
      sessions: activity.sessions.map((session) =>
        activity.id === 1 && session.id === 101
          ? {
              ...session,
              reservedCount: session.maxCapacity,
            }
          : session,
      ),
    }));

    renderRegistrationDetails(registrationsByTrip, fullSessionActivities);
    const editButtons = screen.getAllByRole("button", {
      name: "Edit",
    });

    await user.click(editButtons[5]);

    const currentSession = screen.getByRole("checkbox", {
      name: /Tuesday, March 9.*10:00 AM/i,
    });

    expect(currentSession).toBeChecked();
    expect(currentSession).not.toBeDisabled();
  });
  test("allows the traveler to atomically switch from their current full session", async () => {
    const user = userEvent.setup();

    const fullSessionActivities = activities.map((activity) => ({
      ...activity,
      sessions: activity.sessions.map((session) =>
        activity.id === 1 && session.id === 101
          ? {
              ...session,
              reservedCount: session.maxCapacity,
            }
          : session,
      ),
    }));

    const store = renderRegistrationDetails(
      registrationsByTrip,
      fullSessionActivities,
    );

    const editButtons = screen.getAllByRole("button", {
      name: "Edit",
    });

    await user.click(editButtons[5]);

    const morningSession = screen.getByRole("checkbox", {
      name: /Tuesday, March 9.*10:00 AM/i,
    });

    const afternoonSession = screen.getByRole("checkbox", {
      name: /Tuesday, March 9.*2:00 PM/i,
    });

    expect(morningSession).toBeChecked();
    expect(morningSession).toBeEnabled();

    await user.click(morningSession);
    await user.click(afternoonSession);

    expect(morningSession).not.toBeChecked();
    expect(afternoonSession).toBeChecked();

    const updatedRegistration = {
      ...registration,
      activities: registration.activities.map((activity) =>
        activity.activityId === 1 && activity.sessionId === 101
          ? {
              ...activity,
              sessionId: 102,
            }
          : activity,
      ),
    };

    const updatedActivities = fullSessionActivities.map((activity) => ({
      ...activity,
      sessions: activity.sessions.map((session) => {
        if (activity.id === 1 && session.id === 101) {
          return {
            ...session,
            reservedCount: session.reservedCount - 1,
          };
        }

        if (activity.id === 1 && session.id === 102) {
          return {
            ...session,
            reservedCount: session.reservedCount + 1,
          };
        }

        return session;
      }),
    }));

    globalThis.fetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => updatedRegistration,
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => updatedActivities,
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [updatedRegistration],
      });

    await user.click(
      screen.getByRole("button", {
        name: "Save",
      }),
    );

    await waitFor(() => {
      const savedRegistration = store.getState().registrations.byTrip[1][0];

      expect(savedRegistration.activities).toEqual(
        updatedRegistration.activities,
      );

      expect(savedRegistration.guest).toEqual(registration.guest);

      expect(store.getState().activities.byTrip[1]).toEqual(updatedActivities);

      expect(globalThis.fetch).toHaveBeenLastCalledWith(
        "http://localhost:8080/api/trips/1/registrations",
      );
    });

    const mutationCalls = globalThis.fetch.mock.calls.filter(
      ([, options]) =>
        options?.method === "PUT" || options?.method === "DELETE",
    );

    expect(mutationCalls).toEqual([
      [
        "http://localhost:8080/api/trips/1/registrations/1047/activities/1/sessions/101/switch/102",
        { method: "PUT" },
      ],
    ]);
  });

  test("preserves existing traveler reservations when an atomic session switch fails", async () => {
    const user = userEvent.setup();

    const store = renderRegistrationDetails();

    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});

    try {
      const editButtons = screen.getAllByRole("button", {
        name: "Edit",
      });

      await user.click(editButtons[5]);

      const morningSession = screen.getByRole("checkbox", {
        name: /Tuesday, March 9.*10:00 AM/i,
      });

      const afternoonSession = screen.getByRole("checkbox", {
        name: /Tuesday, March 9.*2:00 PM/i,
      });

      expect(morningSession).toBeChecked();
      expect(afternoonSession).not.toBeChecked();

      await user.click(morningSession);
      await user.click(afternoonSession);

      expect(morningSession).not.toBeChecked();
      expect(afternoonSession).toBeChecked();

      const updatedActivities = activities.map((activity) => ({
        ...activity,
        sessions: activity.sessions.map((session) =>
          activity.id === 1 && session.id === 102
            ? {
                ...session,
                reservedCount: session.maxCapacity,
              }
            : session,
        ),
      }));

      globalThis.fetch
        .mockResolvedValueOnce({
          ok: false,
          status: 409,
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => updatedActivities,
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => [registration],
        });

      await user.click(
        screen.getByRole("button", {
          name: "Save",
        }),
      );

      await waitFor(() => {
        expect(alertSpy).toHaveBeenCalledWith(
          "Failed to switch traveler activity session (409)",
        );

        expect(
          screen.getByRole("button", {
            name: "Save",
          }),
        ).toBeEnabled();

        expect(
          screen.getByRole("button", {
            name: "Cancel",
          }),
        ).toBeEnabled();

        expect(morningSession).toBeEnabled();
        expect(afternoonSession).toBeEnabled();

        expect(afternoonSession).toHaveAccessibleName(/Full/i);

        const savedRegistration = store.getState().registrations.byTrip[1][0];

        expect(savedRegistration.activities).toEqual(registration.activities);

        expect(savedRegistration.guest).toEqual(registration.guest);

        expect(store.getState().activities.byTrip[1]).toEqual(
          updatedActivities,
        );

        expect(globalThis.fetch).toHaveBeenLastCalledWith(
          "http://localhost:8080/api/trips/1/registrations",
        );
      });

      const mutationCalls = globalThis.fetch.mock.calls.filter(
        ([, options]) =>
          options?.method === "PUT" || options?.method === "DELETE",
      );

      expect(mutationCalls).toEqual([
        [
          "http://localhost:8080/api/trips/1/registrations/1047/activities/1/sessions/101/switch/102",
          { method: "PUT" },
        ],
      ]);

      await user.click(afternoonSession);
      await user.click(morningSession);

      expect(morningSession).toBeChecked();
      expect(afternoonSession).not.toBeChecked();
      expect(afternoonSession).toBeDisabled();

      await user.click(
        screen.getByRole("button", {
          name: "Cancel",
        }),
      );

      await user.click(
        screen.getAllByRole("button", {
          name: "Edit",
        })[5],
      );

      expect(
        screen.getByRole("checkbox", {
          name: /Tuesday, March 9.*10:00 AM/i,
        }),
      ).toBeChecked();

      expect(
        screen.getByRole("checkbox", {
          name: /Tuesday, March 9.*2:00 PM/i,
        }),
      ).toBeDisabled();
    } finally {
      alertSpy.mockRestore();
    }
  });
  test("removes an existing trip selection", async () => {
    const user = userEvent.setup();

    const store = renderRegistrationDetails();

    const editButtons = screen.getAllByRole("button", {
      name: "Edit",
    });

    await user.click(editButtons[5]);

    const catamaranCheckbox = screen.getByRole("checkbox", {
      name: /Tuesday, March 9.*10:00 AM/i,
    });

    expect(catamaranCheckbox).toBeChecked();

    const updatedRegistration = {
      ...registration,
      activities: registration.activities.filter(
        (activity) => activity.activityId !== 1,
      ),
    };

    await user.click(catamaranCheckbox);

    expect(catamaranCheckbox).not.toBeChecked();

    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => updatedRegistration,
    });

    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => activities,
    });

    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [updatedRegistration],
    });

    await user.click(
      screen.getByRole("button", {
        name: "Save",
      }),
    );

    expect(globalThis.fetch).toHaveBeenCalledWith(
      "http://localhost:8080/api/trips/1/registrations/1047/activities/1/sessions/101",
      {
        method: "DELETE",
      },
    );

    const savedRegistration = store.getState().registrations.byTrip[1][0];

    expect(savedRegistration.activities).not.toContainEqual(
      expect.objectContaining({
        activityId: 1,
      }),
    );

    expect(savedRegistration.activities).toContainEqual({
      activityId: 4,
      type: "Spa",
      name: "Massage Appointment",
      sessionId: 401,
    });

    expect(savedRegistration.guest).toEqual(registration.guest);

    expect(
      screen.queryByText("Catamaran & Snorkeling"),
    ).not.toBeInTheDocument();

    expect(screen.getByText("Massage Appointment")).toBeInTheDocument();
  });

  test("cancels one session without removing another reservation for the same activity", async () => {
    const user = userEvent.setup();

    const additionalSelection = {
      activityId: 1,
      type: "Excursion",
      name: "Catamaran & Snorkeling",
      sessionId: 102,
    };

    const registrationWithMultipleSessions = {
      ...registration,
      activities: [...registration.activities, additionalSelection],
    };

    const reservedActivities = activities.map((activity) => ({
      ...activity,
      sessions: activity.sessions.map((session) =>
        activity.id === 1 && session.id === 102
          ? { ...session, reservedCount: 1 }
          : session,
      ),
    }));

    const store = renderRegistrationDetails(
      { 1: [registrationWithMultipleSessions] },
      reservedActivities,
    );

    await user.click(screen.getAllByRole("button", { name: "Edit" })[5]);

    const morningSession = screen.getByRole("checkbox", {
      name: /Tuesday, March 9.*10:00 AM/i,
    });

    const afternoonSession = screen.getByRole("checkbox", {
      name: /Tuesday, March 9.*2:00 PM/i,
    });

    expect(morningSession).toBeChecked();
    expect(afternoonSession).toBeChecked();

    await user.click(morningSession);

    expect(morningSession).not.toBeChecked();
    expect(afternoonSession).toBeChecked();

    const updatedRegistration = {
      ...registrationWithMultipleSessions,
      activities: registrationWithMultipleSessions.activities.filter(
        (activity) =>
          !(activity.activityId === 1 && activity.sessionId === 101),
      ),
    };

    const updatedActivities = reservedActivities.map((activity) => ({
      ...activity,
      sessions: activity.sessions.map((session) =>
        activity.id === 1 && session.id === 101
          ? {
              ...session,
              reservedCount: session.reservedCount - 1,
            }
          : session,
      ),
    }));

    globalThis.fetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => updatedRegistration,
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => updatedActivities,
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [updatedRegistration],
      });

    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(store.getState().registrations.byTrip[1][0]).toEqual(
        updatedRegistration,
      );

      expect(store.getState().activities.byTrip[1]).toEqual(updatedActivities);

      expect(screen.getAllByText("Catamaran & Snorkeling")).toHaveLength(1);

      expect(globalThis.fetch).toHaveBeenLastCalledWith(
        "http://localhost:8080/api/trips/1/registrations",
      );
    });

    const mutationCalls = globalThis.fetch.mock.calls.filter(
      ([, options]) =>
        options?.method === "PUT" || options?.method === "DELETE",
    );

    expect(mutationCalls).toEqual([
      [
        "http://localhost:8080/api/trips/1/registrations/1047/activities/1/sessions/101",
        { method: "DELETE" },
      ],
    ]);
  });

  test("does not submit reservation mutations when trip selections are unchanged", async () => {
    const user = userEvent.setup();

    const store = renderRegistrationDetails();

    await user.click(screen.getAllByRole("button", { name: "Edit" })[5]);

    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: "Save" }),
      ).not.toBeInTheDocument();

      expect(screen.getAllByRole("button", { name: "Edit" })[5]).toBeEnabled();

      expect(store.getState().registrations.byTrip[1][0]).toEqual(registration);

      expect(store.getState().activities.byTrip[1]).toEqual(activities);

      expect(globalThis.fetch).toHaveBeenCalledTimes(4);
    });

    const mutationCalls = globalThis.fetch.mock.calls.filter(
      ([, options]) =>
        options?.method === "PUT" || options?.method === "DELETE",
    );

    expect(mutationCalls).toHaveLength(0);
  });

  test("discards unsaved trip selection changes when editing is cancelled", async () => {
    const user = userEvent.setup();

    const store = renderRegistrationDetails();

    await user.click(screen.getAllByRole("button", { name: "Edit" })[5]);

    const morningSession = screen.getByRole("checkbox", {
      name: /Tuesday, March 9.*10:00 AM/i,
    });

    const afternoonSession = screen.getByRole("checkbox", {
      name: /Tuesday, March 9.*2:00 PM/i,
    });

    const jeepTourSession = screen.getByRole("checkbox", {
      name: /Wednesday, March 10.*9:00 AM/i,
    });

    await user.click(morningSession);
    await user.click(afternoonSession);
    await user.click(jeepTourSession);

    expect(morningSession).not.toBeChecked();
    expect(afternoonSession).toBeChecked();
    expect(jeepTourSession).toBeChecked();

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(globalThis.fetch).toHaveBeenCalledTimes(2);

    expect(store.getState().registrations.byTrip[1][0]).toEqual(registration);

    await user.click(screen.getAllByRole("button", { name: "Edit" })[5]);

    expect(
      screen.getByRole("checkbox", {
        name: /Tuesday, March 9.*10:00 AM/i,
      }),
    ).toBeChecked();

    expect(
      screen.getByRole("checkbox", {
        name: /Tuesday, March 9.*2:00 PM/i,
      }),
    ).not.toBeChecked();

    expect(
      screen.getByRole("checkbox", {
        name: /Wednesday, March 10.*9:00 AM/i,
      }),
    ).not.toBeChecked();

    expect(globalThis.fetch).toHaveBeenCalledTimes(2);
  });

  test("allows emergency contact information to be edited and saved", async () => {
    const user = userEvent.setup();

    renderRegistrationDetails();

    const editButtons = screen.getAllByRole("button", {
      name: "Edit",
    });

    await user.click(editButtons[2]);

    const nameInput = screen.getByDisplayValue("Robert Henderson");
    const relationshipInput = screen.getByDisplayValue("Father");
    const phoneInput = screen.getByDisplayValue("216-555-0198");

    await user.clear(nameInput);
    await user.type(nameInput, "Susan Henderson");

    await user.clear(relationshipInput);
    await user.type(relationshipInput, "Mother");

    await user.clear(phoneInput);
    await user.type(phoneInput, "216-555-9999");

    const updatedRegistration = {
      ...registration,
      emergencyContact: {
        name: "Susan Henderson",
        relationship: "Mother",
        phone: "216-555-9999",
      },
    };

    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => updatedRegistration,
    });

    await user.click(
      screen.getByRole("button", {
        name: "Save",
      }),
    );

    expect(globalThis.fetch).toHaveBeenLastCalledWith(
      "http://localhost:8080/api/trips/1/registrations/1047",
      expect.objectContaining({
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
      }),
    );

    const request = globalThis.fetch.mock.calls.at(-1)[1];
    const requestBody = JSON.parse(request.body);

    expect(requestBody.emergencyContact).toEqual({
      name: "Susan Henderson",
      relationship: "Mother",
      phone: "216-555-9999",
    });

    expect(requestBody.travelerNumber).toBe(1047);
  });
  test("allows address information to be edited and saved", async () => {
    const user = userEvent.setup();

    renderRegistrationDetails();

    const editButtons = screen.getAllByRole("button", {
      name: "Edit",
    });

    await user.click(editButtons[3]);

    const streetInput = screen.getByDisplayValue("123 Main Street");
    const cityInput = screen.getByDisplayValue("Cleveland");
    const stateInput = screen.getByDisplayValue("OH");
    const zipInput = screen.getByDisplayValue("44113");

    await user.clear(streetInput);
    await user.type(streetInput, "456 Euclid Avenue");

    await user.clear(cityInput);
    await user.type(cityInput, "Cleveland");

    await user.clear(stateInput);
    await user.type(stateInput, "OH");

    await user.clear(zipInput);
    await user.type(zipInput, "44114");

    const updatedRegistration = {
      ...registration,
      address: {
        street: "456 Euclid Avenue",
        city: "Cleveland",
        state: "OH",
        zipCode: "44114",
      },
    };

    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => updatedRegistration,
    });

    await user.click(
      screen.getByRole("button", {
        name: "Save",
      }),
    );

    expect(globalThis.fetch).toHaveBeenLastCalledWith(
      "http://localhost:8080/api/trips/1/registrations/1047",
      expect.objectContaining({
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
      }),
    );

    const request = globalThis.fetch.mock.calls.at(-1)[1];
    const requestBody = JSON.parse(request.body);

    expect(requestBody.address).toEqual({
      street: "456 Euclid Avenue",
      city: "Cleveland",
      state: "OH",
      zipCode: "44114",
    });

    expect(requestBody.travelerNumber).toBe(1047);
  });
  test("allows special requirements to be edited and saved", async () => {
    const user = userEvent.setup();

    renderRegistrationDetails();

    const editButtons = screen.getAllByRole("button", {
      name: "Edit",
    });

    await user.click(editButtons[4]);

    const accessibilityInput = screen.getByDisplayValue("None");
    const dietaryInput = screen.getByDisplayValue("Vegetarian");

    await user.clear(accessibilityInput);
    await user.type(accessibilityInput, "Wheelchair accessible transportation");

    await user.clear(dietaryInput);
    await user.type(dietaryInput, "Gluten-free");

    const updatedRegistration = {
      ...registration,
      accessibility: "Wheelchair accessible transportation",
      dietaryRequirements: "Gluten-free",
    };

    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => updatedRegistration,
    });

    await user.click(
      screen.getByRole("button", {
        name: "Save",
      }),
    );

    expect(globalThis.fetch).toHaveBeenLastCalledWith(
      "http://localhost:8080/api/trips/1/registrations/1047",
      expect.objectContaining({
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
      }),
    );

    const request = globalThis.fetch.mock.calls.at(-1)[1];
    const requestBody = JSON.parse(request.body);

    expect(requestBody.accessibility).toBe(
      "Wheelchair accessible transportation",
    );
    expect(requestBody.dietaryRequirements).toBe("Gluten-free");
    expect(requestBody.travelerNumber).toBe(1047);
  });

  test.each([
    [null, "2024-03-15", "2024-03-15", "03/15/2024"],
    ["2020-08-12", "2024-03-15", "2024-03-15", "03/15/2024"],
    ["2020-08-12", "", null, null],
  ])(
    "saves traveler passport issue date from %s to %s",
    async (initialDate, enteredDate, savedDate, displayedDate) => {
      const user = userEvent.setup();

      const initialRegistration = {
        ...registration,
        passportIssueDate: initialDate,
      };

      const store = renderRegistrationDetails({
        1: [initialRegistration],
      });

      await user.click(screen.getAllByRole("button", { name: "Edit" })[1]);

      const dateInput = screen.getByLabelText("Passport Issue Date");

      expect(dateInput).toHaveAttribute("type", "date");
      expect(dateInput).toHaveValue(initialDate ?? "");

      fireEvent.change(dateInput, {
        target: { value: enteredDate },
      });

      globalThis.fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ...initialRegistration,
          passportIssueDate: savedDate,
        }),
      });

      await user.click(screen.getByRole("button", { name: "Save" }));

      await waitFor(() => {
        expect(
          screen.queryByLabelText("Passport Issue Date"),
        ).not.toBeInTheDocument();

        expect(
          store.getState().registrations.byTrip[1][0].passportIssueDate,
        ).toBe(savedDate);
      });

      const putCall = globalThis.fetch.mock.calls.find(
        ([, options]) => options?.method === "PUT",
      );

      const requestBody = JSON.parse(putCall[1].body);

      expect(requestBody.passportIssueDate).toBe(enteredDate);
      expect(requestBody.passportExpiration).toBe(
        registration.passportExpiration,
      );
      expect(requestBody.dateOfBirth).toBe(registration.dateOfBirth);
      expect(requestBody.guest).toEqual(registration.guest);
      expect(requestBody.activities).toEqual(registration.activities);

      if (displayedDate) {
        expect(screen.getByText(displayedDate)).toBeInTheDocument();
      } else {
        expect(screen.queryByText("08/12/2020")).not.toBeInTheDocument();
      }
    },
  );

  test("displays an existing traveler passport issue date", () => {
    renderRegistrationDetails({
      1: [
        {
          ...registration,
          passportIssueDate: "2020-08-12",
        },
      ],
    });

    expect(screen.getByText("08/12/2020")).toBeInTheDocument();
  });

  test("cancels traveler passport issue date changes without saving", async () => {
    const user = userEvent.setup();

    const initialRegistration = {
      ...registration,
      passportIssueDate: "2020-08-12",
    };

    const store = renderRegistrationDetails({
      1: [initialRegistration],
    });

    await user.click(screen.getAllByRole("button", { name: "Edit" })[1]);

    fireEvent.change(screen.getByLabelText("Passport Issue Date"), {
      target: { value: "2024-03-15" },
    });

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.getByText("08/12/2020")).toBeInTheDocument();

    expect(
      globalThis.fetch.mock.calls.filter(
        ([, options]) => options?.method === "PUT",
      ),
    ).toHaveLength(0);

    expect(store.getState().registrations.byTrip[1][0]).toEqual(
      initialRegistration,
    );

    await user.click(screen.getAllByRole("button", { name: "Edit" })[1]);

    expect(screen.getByLabelText("Passport Issue Date")).toHaveValue(
      "2020-08-12",
    );
  });
});
