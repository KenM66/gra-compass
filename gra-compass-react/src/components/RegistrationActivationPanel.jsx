import "../styles/RegistrationDetails.css";

const RegistrationActivationPanel = ({
  registration,
  onDeactivate,
  onReactivate,
  isSubmitting = false,
  error = null,
}) => {
  const isActive = registration.isActive !== false;

  const hasGuest =
    registration.bringingGuest === true || registration.guest != null;

  const hasReservations = (registration.activities ?? []).length > 0;

  const cannotDeactivate = isActive && (hasGuest || hasReservations);

  const isDisabled = isSubmitting || cannotDeactivate;

  const handleToggle = () => {
    if (isDisabled) {
      return;
    }

    if (isActive) {
      const confirmed = window.confirm(
        "Are you sure you want to deactivate this traveler? " +
          "They will be excluded from trip totals and reports. " +
          "Their registration information will be retained.",
      );

      if (confirmed) {
        onDeactivate();
      }

      return;
    }

    onReactivate();
  };

  return (
    <section className="details-section">
      <h2>Registration Status</h2>

      <div className="detail-row">
        <span>Active Traveler</span>

        <button
          type="button"
          role="switch"
          aria-label="Active Traveler"
          aria-checked={isActive}
          className={`guest-toggle ${isActive ? "yes" : "no"}`}
          disabled={isDisabled}
          onClick={handleToggle}
        >
          <span className="guest-toggle-label">{isActive ? "Yes" : "No"}</span>

          <span className="guest-toggle-track" aria-hidden="true">
            <span className="guest-toggle-thumb" />
          </span>
        </button>
      </div>

      <p className="registration-status-description">
        {isActive
          ? "This traveler is included in trip totals and reports."
          : "This traveler is excluded from trip totals and reports."}
      </p>

      {isActive && hasGuest && (
        <p className="registration-status-warning">
          Remove the guest before deactivating the traveler.
        </p>
      )}

      {isActive && hasReservations && (
        <p className="registration-status-warning">
          Cancel all activity reservations before deactivating the traveler.
        </p>
      )}

      {isSubmitting && <p role="status">Updating registration status...</p>}

      {error && (
        <p role="alert" className="registration-status-error">
          {error}
        </p>
      )}
    </section>
  );
};

export default RegistrationActivationPanel;
