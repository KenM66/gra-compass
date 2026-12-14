import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useSearchParams } from "react-router-dom";
import { fetchRegistrationsByTrip } from "../store/registrationsSlice";
import "../styles/FlightBookingReport.css";
import { selectActiveRegistrationsByTrip } from "../store/registrationSelectors";

const FlightBookingReport = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const dispatch = useDispatch();

  const tripId = searchParams.get("tripId");

  const trip = useSelector((state) =>
    state.trips.items.find((trip) => trip.id === tripId),
  );

  const registrations = useSelector((state) =>
    selectActiveRegistrationsByTrip(state, tripId),
  );

  useEffect(() => {
    if (tripId) {
      dispatch(fetchRegistrationsByTrip(tripId));
    }
  }, [dispatch, tripId]);

  const travelers = registrations.flatMap((registration) => {
    const primaryTraveler = {
      key: `primary-${registration.travelerNumber}`,
      travelerNumber: registration.travelerNumber,
      travelerType: "Primary",
      firstName: registration.firstName,
      lastName: registration.lastName,
      airport: registration.airport,
      dateOfBirth: registration.dateOfBirth,
      sex: registration.sex,
      passportNumber: registration.passportNumber,
      passportIssueDate: registration.passportIssueDate,
      passportExpiration: registration.passportExpiration,
      tsaPrecheck: registration.tsaPrecheck,
      address: registration.address?.street || "",
      city: registration.address?.city || "",
      state: registration.address?.state || "",
      zipCode: registration.address?.zipCode || "",
      hasGuest: Boolean(
        registration.bringingGuest &&
        registration.guest &&
        registration.guest.airport,
      ),
    };

    if (!registration.bringingGuest || !registration.guest) {
      return [primaryTraveler];
    }

    const guest = {
      key: `guest-${registration.travelerNumber}`,
      travelerNumber: registration.travelerNumber,
      travelerType: "Guest",
      firstName: registration.guest.firstName,
      lastName: registration.guest.lastName,
      airport: registration.guest.airport,
      dateOfBirth: registration.guest.dateOfBirth,
      sex: registration.guest.sex,
      passportNumber: registration.guest.passportNumber,
      passportIssueDate: registration.guest.passportIssueDate,
      passportExpiration: registration.guest.passportExpiration,
      tsaPrecheck: registration.guest.tsaPrecheck,
      address: registration.guest.address?.street || "",
      city: registration.guest.address?.city || "",
      state: registration.guest.address?.state || "",
      zipCode: registration.guest.address?.zipCode || "",
    };

    return [primaryTraveler, guest];
  });

  const flightBookingTravelers = travelers.filter(
    (traveler) => traveler.airport,
  );

  const hasValidReport = trip && flightBookingTravelers.length > 0;

  return (
    <div className="flight-booking-report-page">
      <div className="flight-booking-report-actions">
        <button type="button" onClick={() => navigate(-1)}>
          ← Back to Reports
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          disabled={!hasValidReport}
        >
          Print / Save as PDF
        </button>
      </div>

      {!hasValidReport && (
        <div className="flight-booking-report-empty">
          <h1>No Flight Booking Report Available</h1>

          <p>
            No travelers requiring GRA flight booking were found for this trip.
          </p>
        </div>
      )}

      {hasValidReport && (
        <>
          <h1>Flight Booking Report</h1>
          <h2>{trip.name}</h2>

          <p className="flight-booking-report-count">
            {flightBookingTravelers.length}{" "}
            {flightBookingTravelers.length === 1 ? "traveler" : "travelers"}{" "}
            requiring flight booking
          </p>

          <table className="flight-booking-report-table">
            <thead>
              <tr>
                <th>Airport</th>
                <th>Type</th>
                <th>First Name</th>
                <th>Last Name</th>
                <th>DOB</th>
                <th>Sex</th>
                <th>Passport Number</th>
                <th>Passport Issue Date</th>
                <th>Passport Expiration</th>
                <th>TSA PreCheck</th>
                <th>Address</th>
                <th>City</th>
                <th>State</th>
                <th>ZIP</th>
              </tr>
            </thead>

            <tbody>
              {flightBookingTravelers.map((traveler) => (
                <tr
                  key={traveler.key}
                  className={
                    traveler.travelerType === "Guest"
                      ? "flight-booking-guest-row"
                      : traveler.hasGuest
                        ? "flight-booking-primary-with-guest"
                        : ""
                  }
                >
                  <td>{traveler.airport}</td>
                  <td>{traveler.travelerType}</td>
                  <td>{traveler.firstName}</td>
                  <td>{traveler.lastName}</td>
                  <td>{traveler.dateOfBirth}</td>
                  <td>{traveler.sex}</td>
                  <td>{traveler.passportNumber || "N/A"}</td>
                  <td>{traveler.passportIssueDate || "N/A"}</td>
                  <td>{traveler.passportExpiration || "N/A"}</td>
                  <td>{traveler.tsaPrecheck ? "Yes" : "No"}</td>
                  <td>{traveler.address}</td>
                  <td>{traveler.city}</td>
                  <td>{traveler.state}</td>
                  <td>{traveler.zipCode}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
};

export default FlightBookingReport;
