import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useSearchParams } from "react-router-dom";
import { fetchRegistrationsByTrip } from "../store/registrationsSlice";
import "../styles/EmailAddressReport.css";
import { selectActiveRegistrationsByTrip } from "../store/registrationSelectors";

const EmailAddressReport = () => {
  const [searchParams] = useSearchParams();
  const tripId = searchParams.get("tripId");

  return <EmailAddressReportContent key={tripId} tripId={tripId} />;
};

const EmailAddressReportContent = ({ tripId }) => {
  const dispatch = useDispatch();
  const [copyMessage, setCopyMessage] = useState("");

  const tripRegistrations = useSelector((state) =>
    selectActiveRegistrationsByTrip(state, tripId),
  );

  const status = useSelector((state) => state.registrations.status);

  useEffect(() => {
    if (tripId) {
      dispatch(fetchRegistrationsByTrip(tripId));
    }
  }, [dispatch, tripId]);

  const emailAddresses = [
    ...tripRegistrations.map((registration) => registration.email),
    ...tripRegistrations
      .filter((registration) => registration.bringingGuest)
      .map((registration) => registration.guest?.email),
  ]
    .filter((email) => typeof email === "string")
    .map((email) => email.trim())
    .filter(Boolean)
    .filter((email, index, emails) => emails.indexOf(email) === index)
    .join(", ");

  const handleCopyAddresses = async () => {
    try {
      await navigator.clipboard.writeText(emailAddresses);
      setCopyMessage("Email addresses copied!");
    } catch {
      setCopyMessage("Unable to copy email addresses.");
    }
  };

  return (
    <main className="email-address-report">
      <div className="email-address-card">
        <div className="email-address-card-header">
          <h1>E-Mail Address List</h1>
          <button
            type="button"
            onClick={handleCopyAddresses}
            disabled={!tripId || status !== "succeeded" || !emailAddresses}
          >
            Copy All Addresses
          </button>
        </div>

        {copyMessage && (
          <p className="email-address-copy-message" role="status">
            {copyMessage}
          </p>
        )}

        <div className="email-address-card-content">
          {!tripId ? (
            <p>No trip selected.</p>
          ) : status === "loading" || status === "idle" ? (
            <p>Loading email addresses...</p>
          ) : status === "failed" ? (
            <p role="alert">Failed to load email addresses.</p>
          ) : (
            <p>{emailAddresses || "No email addresses found for this trip."}</p>
          )}
        </div>
      </div>
    </main>
  );
};

export default EmailAddressReport;
