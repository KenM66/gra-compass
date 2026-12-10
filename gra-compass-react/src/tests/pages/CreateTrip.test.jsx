import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import CreateTrip from "../../pages/CreateTrip";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import tripsReducer from "../../store/tripsSlice";

const renderCreateTrip = () => {
  const store = configureStore({
    reducer: {
      trips: tripsReducer,
    },
  });

  render(
    <Provider store={store}>
      <MemoryRouter>
        <CreateTrip />
      </MemoryRouter>
    </Provider>,
  );

  return { store };
};

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => {
      throw new Error(
        "Unexpected real fetch in CreateTrip test. Mock this request explicitly.",
      );
    }),
  );
});

describe("CreateTrip", () => {
  test("displays the create trip form", () => {
    renderCreateTrip();

    expect(
      screen.getByRole("heading", {
        name: "Create Trip",
      }),
    ).toBeInTheDocument();

    expect(screen.getByLabelText("Trip Name")).toBeInTheDocument();

    expect(screen.getByLabelText("Destination")).toBeInTheDocument();

    expect(screen.getByLabelText("Start Date")).toBeInTheDocument();

    expect(screen.getByLabelText("End Date")).toBeInTheDocument();

    expect(screen.getByLabelText("Trip Image")).toBeInTheDocument();

    expect(
      screen.getByRole("button", {
        name: "Create Trip",
      }),
    ).toBeInTheDocument();
  });
  test("requires the trip name, destination, start date, and end date", async () => {
    const user = userEvent.setup();

    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});

    const { store } = renderCreateTrip();

    const tripsBeforeSubmit = store.getState().trips.items;

    await user.click(
      screen.getByRole("button", {
        name: "Create Trip",
      }),
    );

    expect(alertSpy).toHaveBeenCalledWith(
      "Trip name, destination, start date, and end date are required.",
    );

    expect(store.getState().trips.items).toEqual(tripsBeforeSubmit);

    alertSpy.mockRestore();
  });
  test("does not create a trip when the end date is before the start date", async () => {
    const user = userEvent.setup();

    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});

    const { store } = renderCreateTrip();

    const tripsBeforeSubmit = store.getState().trips.items;

    await user.type(screen.getByLabelText("Trip Name"), "Cancún Adventure");

    await user.type(screen.getByLabelText("Destination"), "Cancún, Mexico");

    await user.type(screen.getByLabelText("Start Date"), "2027-03-10");

    await user.type(screen.getByLabelText("End Date"), "2027-03-09");

    await user.click(
      screen.getByRole("button", {
        name: "Create Trip",
      }),
    );

    expect(alertSpy).toHaveBeenCalledWith(
      "End date cannot be before the start date.",
    );

    expect(store.getState().trips.items).toEqual(tripsBeforeSubmit);

    expect(globalThis.fetch).not.toHaveBeenCalled();

    alertSpy.mockRestore();
  });
  test("creates a new trip with the entered information", async () => {
    const user = userEvent.setup();

    const createdTrip = {
      id: "6716f2c8a123456789abcdef",
      name: "Cancún Adventure",
      destination: "Cancún, Mexico",
      startDate: "2027-03-08",
      endDate: "2027-03-13",
      registrationCount: 0,
      registrationCapacity: 0,
      travelerCapacity: 0,
      registrationCloseDate: "",
      registrationsPaused: false,
    };

    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => createdTrip,
    });

    const { store } = renderCreateTrip();

    await user.type(screen.getByLabelText("Trip Name"), "Cancún Adventure");

    await user.type(screen.getByLabelText("Destination"), "Cancún, Mexico");

    await user.type(screen.getByLabelText("Start Date"), "2027-03-08");

    await user.type(screen.getByLabelText("End Date"), "2027-03-13");

    await user.click(
      screen.getByRole("button", {
        name: "Create Trip",
      }),
    );

    await waitFor(() => {
      expect(store.getState().trips.items).toContainEqual(createdTrip);
    });

    expect(globalThis.fetch).toHaveBeenCalledTimes(1);

    const [, requestOptions] = globalThis.fetch.mock.calls[0];

    expect(requestOptions.method).toBe("POST");

    const requestBody = JSON.parse(requestOptions.body);

    expect(requestBody).not.toHaveProperty("registrationCount");

    expect(requestBody).toMatchObject({
      registrationCapacity: 0,
      travelerCapacity: 0,
    });
  });
  test("trims whitespace from the trip name and destination", async () => {
    const user = userEvent.setup();

    const createdTrip = {
      id: "6716f2c8a123456789abcdef",
      name: "Cancún Adventure",
      destination: "Cancún, Mexico",
      startDate: "2027-03-08",
      endDate: "2027-03-13",
      registrationCount: 0,
      registrationCapacity: 0,
      travelerCapacity: 0,
      registrationCloseDate: "",
      registrationsPaused: false,
    };

    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => createdTrip,
    });

    const { store } = renderCreateTrip();

    await user.type(
      screen.getByLabelText("Trip Name"),
      "   Cancún Adventure   ",
    );

    await user.type(
      screen.getByLabelText("Destination"),
      "   Cancún, Mexico   ",
    );

    await user.type(screen.getByLabelText("Start Date"), "2027-03-08");

    await user.type(screen.getByLabelText("End Date"), "2027-03-13");

    await user.click(
      screen.getByRole("button", {
        name: "Create Trip",
      }),
    );

    await waitFor(() => {
      const trips = store.getState().trips.items;
      const createdTrip = trips.find(
        (trip) => trip.name === "Cancún Adventure",
      );

      expect(createdTrip).toBeDefined();
      expect(createdTrip.name).toBe("Cancún Adventure");
      expect(createdTrip.destination).toBe("Cancún, Mexico");
    });
  });
  test("displays a preview when a trip image is selected", async () => {
    const user = userEvent.setup();

    const createdTrip = {
      id: "6716f2c8a123456789abcdef",
      name: "Cancún Adventure",
      destination: "Cancún, Mexico",
      startDate: "2027-03-08",
      endDate: "2027-03-13",
      registrationCount: 0,
      registrationCapacity: 0,
      travelerCapacity: 0,
      registrationCloseDate: "",
      registrationsPaused: false,
    };

    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => createdTrip,
    });

    const createObjectURLSpy = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:trip-preview");

    renderCreateTrip();

    const imageFile = new File(["trip image"], "cancun.jpg", {
      type: "image/jpeg",
    });

    await user.upload(screen.getByLabelText("Trip Image"), imageFile);

    expect(createObjectURLSpy).toHaveBeenCalledWith(imageFile);

    expect(
      screen.getByRole("img", {
        name: "Trip preview",
      }),
    ).toHaveAttribute("src", "blob:trip-preview");

    createObjectURLSpy.mockRestore();
  });
  test("navigates to the dashboard after successfully creating a trip", async () => {
    const user = userEvent.setup();
    const createdTrip = {
      id: "6716f2c8a123456789abcdef",
      name: "Cancún Adventure",
      destination: "Cancún, Mexico",
      startDate: "2027-03-08",
      endDate: "2027-03-13",
      registrationCount: 0,
      registrationCapacity: 0,
      travelerCapacity: 0,
      registrationCloseDate: "",
      registrationsPaused: false,
    };

    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => createdTrip,
    });

    const store = configureStore({
      reducer: {
        trips: tripsReducer,
      },
    });

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={["/trips/create"]}>
          <Routes>
            <Route path="/trips/create" element={<CreateTrip />} />
            <Route path="/" element={<div>Dashboard Destination</div>} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    await user.type(screen.getByLabelText("Trip Name"), "Cancún Adventure");

    await user.type(screen.getByLabelText("Destination"), "Cancún, Mexico");

    await user.type(screen.getByLabelText("Start Date"), "2027-03-08");

    await user.type(screen.getByLabelText("End Date"), "2027-03-13");

    await user.click(
      screen.getByRole("button", {
        name: "Create Trip",
      }),
    );

    expect(screen.getByText("Dashboard Destination")).toBeInTheDocument();
  });
});
