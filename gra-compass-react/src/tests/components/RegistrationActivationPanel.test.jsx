import { render, screen, fireEvent } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import RegistrationActivationPanel from "../../components/RegistrationActivationPanel";

const activeRegistration = {
  travelerNumber: 1047,
  firstName: "Robert",
  lastName: "Henderson",
  isActive: true,
  bringingGuest: false,
  guest: null,
  activities: [],
};

const inactiveRegistration = {
  ...activeRegistration,
  isActive: false,
};

const renderPanel = (overrides = {}) => {
  const props = {
    registration: activeRegistration,
    onDeactivate: vi.fn(),
    onReactivate: vi.fn(),
    isSubmitting: false,
    error: null,
    ...overrides,
  };

  const result = render(<RegistrationActivationPanel {...props} />);

  return {
    ...result,
    ...props,
  };
};

const getToggle = () =>
  screen.getByRole("switch", {
    name: "Active Traveler",
  });

afterEach(() => {
  vi.restoreAllMocks();
});

describe("RegistrationActivationPanel", () => {
  it("displays the registration status heading", () => {
    renderPanel();

    expect(
      screen.getByRole("heading", {
        name: "Registration Status",
      }),
    ).toBeInTheDocument();
  });

  it("displays an active registration", () => {
    renderPanel();

    expect(getToggle()).toHaveAttribute("aria-checked", "true");

    expect(screen.getByText("Yes")).toBeInTheDocument();

    expect(
      screen.getByText("This traveler is included in trip totals and reports."),
    ).toBeInTheDocument();
  });

  it("treats a legacy registration without isActive as active", () => {
    const legacyRegistration = {
      ...activeRegistration,
    };

    delete legacyRegistration.isActive;

    renderPanel({
      registration: legacyRegistration,
    });

    expect(getToggle()).toHaveAttribute("aria-checked", "true");
  });

  it("displays an inactive registration", () => {
    renderPanel({
      registration: inactiveRegistration,
    });

    expect(getToggle()).toHaveAttribute("aria-checked", "false");

    expect(screen.getByText("No")).toBeInTheDocument();

    expect(
      screen.getByText(
        "This traveler is excluded from trip totals and reports.",
      ),
    ).toBeInTheDocument();
  });

  it("requests confirmation before deactivating a traveler", () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);

    const { onDeactivate, onReactivate } = renderPanel();

    fireEvent.click(getToggle());

    expect(confirm).toHaveBeenCalledTimes(1);

    expect(confirm).toHaveBeenCalledWith(
      expect.stringContaining("Are you sure you want to deactivate"),
    );

    expect(onDeactivate).toHaveBeenCalledTimes(1);
    expect(onReactivate).not.toHaveBeenCalled();
  });

  it("does not deactivate when confirmation is cancelled", () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);

    const { onDeactivate } = renderPanel();

    fireEvent.click(getToggle());

    expect(onDeactivate).not.toHaveBeenCalled();

    expect(getToggle()).toHaveAttribute("aria-checked", "true");
  });

  it("reactivates an inactive traveler without confirmation", () => {
    const confirm = vi.spyOn(window, "confirm");

    const { onDeactivate, onReactivate } = renderPanel({
      registration: inactiveRegistration,
    });

    fireEvent.click(getToggle());

    expect(onReactivate).toHaveBeenCalledTimes(1);
    expect(onDeactivate).not.toHaveBeenCalled();
    expect(confirm).not.toHaveBeenCalled();
  });

  it.each([
    {
      bringingGuest: true,
      guest: null,
    },
    {
      bringingGuest: false,
      guest: { firstName: "Amanda" },
    },
    {
      bringingGuest: true,
      guest: { firstName: "Amanda" },
    },
  ])("prevents deactivation when a guest exists: %j", (guestData) => {
    const { onDeactivate } = renderPanel({
      registration: {
        ...activeRegistration,
        ...guestData,
      },
    });

    expect(getToggle()).toBeDisabled();

    expect(
      screen.getByText("Remove the guest before deactivating the traveler."),
    ).toBeInTheDocument();

    fireEvent.click(getToggle());

    expect(onDeactivate).not.toHaveBeenCalled();
  });

  it("prevents deactivation when activity reservations exist", () => {
    const { onDeactivate } = renderPanel({
      registration: {
        ...activeRegistration,
        activities: [
          {
            activityId: "activity123",
            sessionId: 1,
          },
        ],
      },
    });

    expect(getToggle()).toBeDisabled();

    expect(
      screen.getByText(
        "Cancel all activity reservations before deactivating the traveler.",
      ),
    ).toBeInTheDocument();

    fireEvent.click(getToggle());

    expect(onDeactivate).not.toHaveBeenCalled();
  });

  it("displays both restrictions when both are present", () => {
    renderPanel({
      registration: {
        ...activeRegistration,
        bringingGuest: true,
        guest: { firstName: "Amanda" },
        activities: [
          {
            activityId: "activity123",
            sessionId: 1,
          },
        ],
      },
    });

    expect(getToggle()).toBeDisabled();

    expect(
      screen.getByText("Remove the guest before deactivating the traveler."),
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        "Cancel all activity reservations before deactivating the traveler.",
      ),
    ).toBeInTheDocument();
  });

  it("allows deactivation when activities are missing", () => {
    renderPanel({
      registration: {
        ...activeRegistration,
        activities: undefined,
      },
    });

    expect(getToggle()).toBeEnabled();
  });

  it("allows reactivation even when legacy reservations exist", () => {
    renderPanel({
      registration: {
        ...inactiveRegistration,
        bringingGuest: true,
        guest: { firstName: "Amanda" },
        activities: [
          {
            activityId: "activity123",
            sessionId: 1,
          },
        ],
      },
    });

    expect(getToggle()).toBeEnabled();
  });

  it.each([true, false])(
    "disables the toggle during submission when isActive is %s",
    (isActive) => {
      const { onDeactivate, onReactivate } = renderPanel({
        registration: {
          ...activeRegistration,
          isActive,
        },
        isSubmitting: true,
      });

      expect(getToggle()).toBeDisabled();

      expect(
        screen.getByText("Updating registration status..."),
      ).toBeInTheDocument();

      fireEvent.click(getToggle());

      expect(onDeactivate).not.toHaveBeenCalled();
      expect(onReactivate).not.toHaveBeenCalled();
    },
  );

  it("displays an API error message", () => {
    renderPanel({
      error: "Registration changed concurrently. Please retry.",
    });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Registration changed concurrently. Please retry.",
    );
  });

  it("does not optimistically change activation status", () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);

    const { onDeactivate } = renderPanel();

    fireEvent.click(getToggle());

    expect(onDeactivate).toHaveBeenCalledTimes(1);

    expect(getToggle()).toHaveAttribute("aria-checked", "true");
  });

  it("reflects updated activation status when props change", () => {
    const { rerender, onDeactivate, onReactivate } = renderPanel();

    rerender(
      <RegistrationActivationPanel
        registration={inactiveRegistration}
        onDeactivate={onDeactivate}
        onReactivate={onReactivate}
        isSubmitting={false}
        error={null}
      />,
    );

    expect(getToggle()).toHaveAttribute("aria-checked", "false");
  });
});
