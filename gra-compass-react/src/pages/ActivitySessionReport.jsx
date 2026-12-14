import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useSearchParams } from "react-router-dom";
import { fetchRegistrationsByTrip } from "../store/registrationsSlice";
import { fetchActivities } from "../store/activitiesSlice";
import { selectActiveRegistrationsByTrip } from "../store/registrationSelectors";

import "../styles/ActivitySessionReport.css";

const ActivitySessionReport = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const dispatch = useDispatch();

  const tripId = searchParams.get("tripId");
  const sessionIds = (searchParams.get("sessionIds") || "")
    .split(",")
    .filter(Boolean);

  const trip = useSelector((state) =>
    state.trips.items.find((trip) => trip.id === tripId),
  );

  const tripRegistrations = useSelector((state) =>
    selectActiveRegistrationsByTrip(state, tripId),
  );

  const tripActivities = useSelector(
    (state) => state.activities.byTrip[tripId] || [],
  );

  const tripSelections = tripActivities;

  useEffect(() => {
    if (tripId) {
      dispatch(fetchRegistrationsByTrip(tripId));
      dispatch(fetchActivities(tripId));
    }
  }, [dispatch, tripId]);

  const reportSessions = tripSelections
    .flatMap((selection) =>
      selection.sessions.map((session) => ({
        ...session,
        selectionId: selection.id,
        selectionName: selection.name,
        selectionType: selection.type,
      })),
    )
    .filter((session) =>
      sessionIds.includes(`${session.selectionId}:${session.id}`),
    )
    .sort(
      (a, b) =>
        new Date(`${a.date}T${a.time}`) - new Date(`${b.date}T${b.time}`),
    );

  const hasValidReport =
    trip && sessionIds.length > 0 && reportSessions.length > 0;

  const getSessionAttendees = (sessionId) => {
    return tripRegistrations.flatMap((registration) => {
      const attendees = [];

      const primaryIsAttending = (registration.activities ?? []).some(
        (activity) => activity.sessionId === sessionId,
      );

      if (primaryIsAttending) {
        attendees.push(registration);
      }

      const guestIsAttending = (registration.guest?.activities ?? []).some(
        (activity) => activity.sessionId === sessionId,
      );

      if (guestIsAttending) {
        attendees.push({
          ...registration.guest,
          travelerNumber: `${registration.travelerNumber}(G)`,
        });
      }

      return attendees;
    });
  };

  return (
    <div className="activity-report-page">
      <div className="activity-report-actions">
        <button type="button" onClick={() => navigate(-1)}>
          ← Back to Reports
        </button>

        <button type="button" onClick={() => window.print()}>
          Print / Save as PDF
        </button>
      </div>

      {!hasValidReport && (
        <div className="activity-report-empty">
          <h1>No Report Available</h1>
          <p>
            Select a trip and at least one activity session to generate a
            report.
          </p>
        </div>
      )}
      {hasValidReport && (
        <>
          <h1>Activity Session Report</h1>

          {trip && <h2>{trip.name}</h2>}

          {reportSessions.map((session) => (
            <section key={session.id} className="activity-report-session">
              <h3>{session.selectionName}</h3>

              <p>
                {new Date(`${session.date}T${session.time}`).toLocaleString(
                  "en-US",
                  {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  },
                )}
              </p>

              <p>
                {getSessionAttendees(session.id).length} attendees ·{" "}
                {session.maxCapacity} capacity
              </p>
              <div>
                <h4>Attendees</h4>

                {getSessionAttendees(session.id).length > 0 ? (
                  <table className="activity-report-attendees">
                    <thead>
                      <tr>
                        <th className="check-in-column">✓</th>
                        <th>Traveler #</th>
                        <th>Name</th>
                      </tr>
                    </thead>

                    <tbody>
                      {getSessionAttendees(session.id).map((registration) => (
                        <tr key={registration.travelerNumber}>
                          <td className="check-in-column">
                            <span className="check-in-box"></span>
                          </td>
                          <td>{registration.travelerNumber}</td>
                          <td>
                            {registration.firstName} {registration.lastName}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p>No attendees found in current registration data.</p>
                )}
              </div>
            </section>
          ))}
        </>
      )}
    </div>
  );
};

export default ActivitySessionReport;
