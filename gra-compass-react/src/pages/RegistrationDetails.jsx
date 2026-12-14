import { useParams, useNavigate } from "react-router-dom";
import "../styles/RegistrationDetails.css";
import { fetchActivities } from "../store/activitiesSlice";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchRegistrationsByTrip,
  updateRegistration,
  reserveTravelerActivity,
  cancelTravelerActivity,
  switchTravelerActivitySession,
  deactivateTraveler,
  reactivateTraveler,
} from "../store/registrationsSlice";
import { fetchTrips } from "../store/tripsSlice";
import RegistrationActivationPanel from "../components/RegistrationActivationPanel";
import { formatDate } from "../utils/dateUtils";

const RegistrationDetails = () => {
  const { tripId, id } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const tripRegistrations = useSelector(
    (state) => state.registrations.byTrip[tripId] || [],
  );

  useEffect(() => {
    dispatch(fetchRegistrationsByTrip(tripId));
    dispatch(fetchActivities(tripId));
  }, [dispatch, tripId]);

  const [isEditingPersonalInfo, setIsEditingPersonalInfo] = useState(false);

  const [editPersonalInfo, setEditPersonalInfo] = useState({
    firstName: "",
    preferredName: "",
    lastName: "",
    sex: "",
    email: "",
    phone: "",
    dateOfBirth: "",
  });
  const [isEditingAddress, setIsEditingAddress] = useState(false);

  const [editAddress, setEditAddress] = useState({
    street: "",
    city: "",
    state: "",
    zipCode: "",
  });

  const [isEditingTravelInfo, setIsEditingTravelInfo] = useState(false);

  const [editTravelInfo, setEditTravelInfo] = useState({
    airport: "",
    tsaPrecheck: false,
    passportNumber: "",
    passportIssueDate: "",
    passportExpiration: "",
  });

  const [isEditingEmergencyContact, setIsEditingEmergencyContact] =
    useState(false);

  const [editEmergencyContact, setEditEmergencyContact] = useState({
    name: "",
    relationship: "",
    phone: "",
  });

  const [isEditingSpecialRequirements, setIsEditingSpecialRequirements] =
    useState(false);

  const [editSpecialRequirements, setEditSpecialRequirements] = useState({
    accessibility: "",
    dietaryRequirements: "",
  });
  const [isEditingSelections, setIsEditingSelections] = useState(false);
  const [editSelections, setEditSelections] = useState([]);
  const [isSavingSelections, setIsSavingSelections] = useState(false);
  const [isUpdatingActivation, setIsUpdatingActivation] = useState(false);

  const [activationError, setActivationError] = useState(null);

  const registration = tripRegistrations.find(
    (registration) => registration.travelerNumber === Number(id),
  );
  const activities = useSelector(
    (state) => state.activities.byTrip[tripId] ?? [],
  );
  if (!registration) {
    return (
      <main className="registration-details-page">
        <p>Loading registration...</p>
      </main>
    );
  }

  const availableSelections = activities;

  const hasGuest = registration?.bringingGuest ?? false;
  const guestInfo = registration?.guest ?? null;
  const isInactive = registration.isActive === false;
  const hasActivityReservations = (registration.activities ?? []).length > 0;

  const handleActivationChange = async (activate) => {
    if (isUpdatingActivation) {
      return;
    }

    setIsUpdatingActivation(true);
    setActivationError(null);

    try {
      const activationAction = activate
        ? reactivateTraveler
        : deactivateTraveler;

      await dispatch(
        activationAction({
          tripId,
          travelerNumber: registration.travelerNumber,
        }),
      ).unwrap();

      try {
        await dispatch(fetchTrips()).unwrap();
      } catch {
        setActivationError(
          "Registration status updated, but trip totals could not be refreshed.",
        );
      }
    } catch (error) {
      setActivationError(
        error.message || "Failed to update registration status.",
      );
    } finally {
      setIsUpdatingActivation(false);
    }
  };

  const handleSavePersonalInfo = async () => {
    const updatedRegistration = {
      ...registration,
      ...editPersonalInfo,
    };

    await dispatch(
      updateRegistration({
        tripId,
        travelerNumber: registration.travelerNumber,
        registration: updatedRegistration,
      }),
    ).unwrap();

    setIsEditingPersonalInfo(false);
  };

  const handleSaveAddress = async () => {
    const updatedRegistration = {
      ...registration,
      address: {
        ...registration.address,
        ...editAddress,
      },
    };

    await dispatch(
      updateRegistration({
        tripId,
        travelerNumber: registration.travelerNumber,
        registration: updatedRegistration,
      }),
    ).unwrap();

    setIsEditingAddress(false);
  };

  const handleSaveSelections = async () => {
    if (isSavingSelections) {
      return;
    }

    const existingSelections = registration.activities ?? [];

    const matchesSelection = (first, second) =>
      first.activityId === second.activityId &&
      first.sessionId === second.sessionId;

    let selectionsToCancel = existingSelections.filter(
      (existing) =>
        !editSelections.some((edited) => matchesSelection(existing, edited)),
    );

    let selectionsToReserve = editSelections.filter(
      (edited) =>
        !existingSelections.some((existing) =>
          matchesSelection(existing, edited),
        ),
    );

    const sessionSwitches = [];

    const affectedActivityIds = new Set([
      ...selectionsToCancel.map((selection) => selection.activityId),
      ...selectionsToReserve.map((selection) => selection.activityId),
    ]);

    for (const activityId of affectedActivityIds) {
      const removedSessions = selectionsToCancel.filter(
        (selection) => selection.activityId === activityId,
      );

      const addedSessions = selectionsToReserve.filter(
        (selection) => selection.activityId === activityId,
      );

      if (removedSessions.length === 1 && addedSessions.length === 1) {
        sessionSwitches.push({
          activityId,
          currentSessionId: removedSessions[0].sessionId,
          newSessionId: addedSessions[0].sessionId,
        });

        selectionsToCancel = selectionsToCancel.filter(
          (selection) => selection.activityId !== activityId,
        );

        selectionsToReserve = selectionsToReserve.filter(
          (selection) => selection.activityId !== activityId,
        );
      }
    }

    setIsSavingSelections(true);

    try {
      for (const sessionSwitch of sessionSwitches) {
        await dispatch(
          switchTravelerActivitySession({
            tripId,
            travelerNumber: registration.travelerNumber,
            ...sessionSwitch,
          }),
        ).unwrap();
      }

      for (const selection of selectionsToReserve) {
        await dispatch(
          reserveTravelerActivity({
            tripId,
            travelerNumber: registration.travelerNumber,
            activityId: selection.activityId,
            sessionId: selection.sessionId,
          }),
        ).unwrap();
      }

      for (const selection of selectionsToCancel) {
        await dispatch(
          cancelTravelerActivity({
            tripId,
            travelerNumber: registration.travelerNumber,
            activityId: selection.activityId,
            sessionId: selection.sessionId,
          }),
        ).unwrap();
      }

      setIsEditingSelections(false);
    } catch (error) {
      alert(error.message || "Failed to save trip selections.");
    } finally {
      try {
        await dispatch(fetchActivities(tripId));
        await dispatch(fetchRegistrationsByTrip(tripId));
      } finally {
        setIsSavingSelections(false);
      }
    }
  };
  const formatSessionDateTime = (date, time) => {
    const sessionDate = new Date(`${date}T${time}`);

    return sessionDate.toLocaleString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  };

  return (
    <main className="registration-details-page">
      <button
        type="button"
        className="back-to-registrations-button"
        onClick={() => navigate(`/trips/${tripId}/manage?tab=registrations`)}
      >
        ← Back to Registrations
      </button>

      <div className="details-header">
        <div>
          <p className="traveler-number">
            Traveler #{registration.travelerNumber}
          </p>

          <h1>
            {registration.firstName} {registration.lastName}
          </h1>

          <p>{registration.email}</p>
        </div>
      </div>

      <div className="details-grid">
        <section className="details-section">
          <div className="details-section-header">
            <h2>Personal Information</h2>

            <button
              type="button"
              onClick={() => {
                setEditPersonalInfo({
                  firstName: registration.firstName || "",
                  preferredName: registration.preferredName || "",
                  lastName: registration.lastName || "",
                  sex: registration.sex || "",
                  email: registration.email || "",
                  phone: registration.phone || "",
                  dateOfBirth: registration.dateOfBirth || "",
                });

                setIsEditingPersonalInfo(true);
              }}
            >
              Edit
            </button>
          </div>

          <div className="detail-row">
            <span>First Name</span>

            {isEditingPersonalInfo ? (
              <input
                type="text"
                value={editPersonalInfo.firstName}
                onChange={(event) =>
                  setEditPersonalInfo({
                    ...editPersonalInfo,
                    firstName: event.target.value,
                  })
                }
              />
            ) : (
              <strong>{registration.firstName || ""}</strong>
            )}
          </div>
          {(isEditingPersonalInfo || registration.preferredName) && (
            <div className="detail-row">
              <span>Preferred Name (Optional)</span>

              {isEditingPersonalInfo ? (
                <input
                  type="text"
                  value={editPersonalInfo.preferredName}
                  onChange={(event) =>
                    setEditPersonalInfo({
                      ...editPersonalInfo,
                      preferredName: event.target.value,
                    })
                  }
                />
              ) : (
                <span>{registration.preferredName}</span>
              )}
            </div>
          )}

          <div className="detail-row">
            <span>Last Name</span>

            {isEditingPersonalInfo ? (
              <input
                type="text"
                value={editPersonalInfo.lastName}
                onChange={(event) =>
                  setEditPersonalInfo({
                    ...editPersonalInfo,
                    lastName: event.target.value,
                  })
                }
              />
            ) : (
              <strong>{registration.lastName || ""}</strong>
            )}
          </div>
          <div className="detail-row">
            <span>Sex</span>

            {isEditingPersonalInfo ? (
              <select
                aria-label="Sex"
                value={editPersonalInfo.sex}
                onChange={(event) =>
                  setEditPersonalInfo({
                    ...editPersonalInfo,
                    sex: event.target.value,
                  })
                }
              >
                <option value="">Select Sex</option>

                {editPersonalInfo.sex &&
                  !["Male", "Female"].includes(editPersonalInfo.sex) && (
                    <option value={editPersonalInfo.sex}>
                      {editPersonalInfo.sex}
                    </option>
                  )}

                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            ) : (
              <strong>{registration.sex || ""}</strong>
            )}
          </div>

          <div className="detail-row">
            <span>Email</span>

            {isEditingPersonalInfo ? (
              <input
                type="email"
                value={editPersonalInfo.email}
                onChange={(event) =>
                  setEditPersonalInfo({
                    ...editPersonalInfo,
                    email: event.target.value,
                  })
                }
              />
            ) : (
              <strong>{registration.email || ""}</strong>
            )}
          </div>

          <div className="detail-row">
            <span>Phone</span>

            {isEditingPersonalInfo ? (
              <input
                type="tel"
                value={editPersonalInfo.phone}
                onChange={(event) =>
                  setEditPersonalInfo({
                    ...editPersonalInfo,
                    phone: event.target.value,
                  })
                }
              />
            ) : (
              <strong>{registration.phone || ""}</strong>
            )}
          </div>

          <div className="detail-row">
            <span>Date of Birth</span>

            {isEditingPersonalInfo ? (
              <input
                type="date"
                aria-label="Date of Birth"
                value={editPersonalInfo.dateOfBirth}
                onChange={(event) =>
                  setEditPersonalInfo({
                    ...editPersonalInfo,
                    dateOfBirth: event.target.value,
                  })
                }
              />
            ) : (
              <strong>{formatDate(registration.dateOfBirth)}</strong>
            )}
          </div>
          {isEditingPersonalInfo && (
            <div className="personal-info-edit-actions">
              <button type="button" onClick={handleSavePersonalInfo}>
                Save
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditPersonalInfo({
                    firstName: registration.firstName || "",
                    preferredName: registration.preferredName || "",
                    lastName: registration.lastName || "",
                    sex: registration.sex || "",
                    email: registration.email || "",
                    phone: registration.phone || "",
                    dateOfBirth: registration.dateOfBirth || "",
                  });

                  setIsEditingPersonalInfo(false);
                }}
              >
                Cancel
              </button>
            </div>
          )}
        </section>

        <section className="details-section">
          <div className="details-section-header">
            <h2>Travel Information</h2>

            <button
              type="button"
              onClick={() => {
                setEditTravelInfo({
                  airport: registration.airport || "",
                  tsaPrecheck: registration.tsaPrecheck ?? false,
                  passportNumber: registration.passportNumber || "",
                  passportIssueDate: registration.passportIssueDate || "",
                  passportExpiration: registration.passportExpiration || "",
                });

                setIsEditingTravelInfo(true);
              }}
            >
              Edit
            </button>
          </div>
          <div className="detail-row">
            <span>Departure Airport</span>

            {isEditingTravelInfo ? (
              <input
                type="text"
                value={editTravelInfo.airport}
                onChange={(event) =>
                  setEditTravelInfo({
                    ...editTravelInfo,
                    airport: event.target.value.toUpperCase(),
                  })
                }
                maxLength={3}
              />
            ) : (
              <strong>{registration.airport || ""}</strong>
            )}
          </div>

          <div className="detail-row">
            <span>TSA PreCheck</span>

            {isEditingTravelInfo ? (
              <button
                type="button"
                className={`yes-no-toggle ${
                  editTravelInfo.tsaPrecheck ? "yes" : "no"
                }`}
                onClick={() =>
                  setEditTravelInfo({
                    ...editTravelInfo,
                    tsaPrecheck: !editTravelInfo.tsaPrecheck,
                  })
                }
              >
                {editTravelInfo.tsaPrecheck ? "Yes" : "No"}
              </button>
            ) : (
              <strong>{registration.tsaPrecheck ? "Yes" : "No"}</strong>
            )}
          </div>

          <div className="detail-row">
            <span>Passport Number</span>

            {isEditingTravelInfo ? (
              <input
                type="text"
                value={editTravelInfo.passportNumber}
                onChange={(event) =>
                  setEditTravelInfo({
                    ...editTravelInfo,
                    passportNumber: event.target.value,
                  })
                }
              />
            ) : (
              <strong>{registration.passportNumber}</strong>
            )}
          </div>
          <div className="detail-row">
            <span>Passport Issue Date</span>

            {isEditingTravelInfo ? (
              <input
                type="date"
                aria-label="Passport Issue Date"
                value={editTravelInfo.passportIssueDate}
                onChange={(event) =>
                  setEditTravelInfo({
                    ...editTravelInfo,
                    passportIssueDate: event.target.value,
                  })
                }
              />
            ) : (
              <strong>{formatDate(registration.passportIssueDate)}</strong>
            )}
          </div>

          <div className="detail-row">
            <span>Passport Expiration</span>

            {isEditingTravelInfo ? (
              <input
                type="date"
                aria-label="Passport Expiration"
                value={editTravelInfo.passportExpiration}
                onChange={(event) =>
                  setEditTravelInfo({
                    ...editTravelInfo,
                    passportExpiration: event.target.value,
                  })
                }
              />
            ) : (
              <strong>{formatDate(registration.passportExpiration)}</strong>
            )}
          </div>
          {isEditingTravelInfo && (
            <div className="travel-info-edit-actions">
              <button
                type="button"
                onClick={async () => {
                  const updatedRegistration = {
                    ...registration,
                    ...editTravelInfo,
                  };

                  await dispatch(
                    updateRegistration({
                      tripId,
                      travelerNumber: registration.travelerNumber,
                      registration: updatedRegistration,
                    }),
                  ).unwrap();

                  setIsEditingTravelInfo(false);
                }}
              >
                Save
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditTravelInfo({
                    airport: registration.airport || "",
                    tsaPrecheck: registration.tsaPrecheck ?? false,
                    passportNumber: registration.passportNumber || "",
                    passportIssueDate: registration.passportIssueDate || "",
                    passportExpiration: registration.passportExpiration || "",
                  });

                  setIsEditingTravelInfo(false);
                }}
              >
                Cancel
              </button>
            </div>
          )}
        </section>

        <section className="details-section">
          <h2>Guest Information</h2>

          <div className="detail-row">
            <span>Bringing Guest</span>

            <button
              type="button"
              className={`guest-toggle ${hasGuest ? "yes" : "no"}`}
              disabled={isUpdatingActivation || (isInactive && !hasGuest)}
              onClick={async () => {
                if (hasGuest) {
                  const confirmed = window.confirm(
                    "Are you sure you want to remove this guest? All guest information for this traveler will be deleted and cannot be undone.",
                  );

                  if (!confirmed) {
                    return;
                  }

                  const updatedRegistration = {
                    ...registration,
                    bringingGuest: false,
                    guest: null,
                  };

                  await dispatch(
                    updateRegistration({
                      tripId,
                      travelerNumber: registration.travelerNumber,
                      registration: updatedRegistration,
                    }),
                  ).unwrap();

                  return;
                }

                const updatedRegistration = {
                  ...registration,
                  bringingGuest: true,
                  guest: {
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
                  },
                };

                await dispatch(
                  updateRegistration({
                    tripId,
                    travelerNumber: registration.travelerNumber,
                    registration: updatedRegistration,
                  }),
                ).unwrap();
              }}
            >
              <span className="guest-toggle-label">
                {hasGuest ? "Yes" : "No"}
              </span>

              <span className="guest-toggle-track">
                <span className="guest-toggle-thumb" />
              </span>
            </button>
          </div>

          {hasGuest && guestInfo && (
            <>
              <div className="detail-row">
                <span>Guest Name</span>
                <strong>
                  {guestInfo.firstName} {guestInfo.lastName}
                </strong>
              </div>

              <div className="detail-row">
                <span>Guest Email</span>
                <strong>{guestInfo.email}</strong>
              </div>

              <button
                type="button"
                onClick={() =>
                  navigate(`/trips/${tripId}/registrations/${id}/guest`)
                }
              >
                View Guest Information
              </button>
            </>
          )}
        </section>

        <section className="details-section">
          <div className="details-section-header">
            <h2>Emergency Contact</h2>

            <button
              type="button"
              onClick={() => {
                setEditEmergencyContact({
                  name: registration.emergencyContact.name || "",
                  relationship:
                    registration.emergencyContact.relationship || "",
                  phone: registration.emergencyContact.phone || "",
                });

                setIsEditingEmergencyContact(true);
              }}
            >
              Edit
            </button>
          </div>

          <div className="detail-row">
            <span>Name</span>
            {isEditingEmergencyContact ? (
              <input
                type="text"
                value={editEmergencyContact.name}
                onChange={(event) =>
                  setEditEmergencyContact({
                    ...editEmergencyContact,
                    name: event.target.value,
                  })
                }
              />
            ) : (
              <strong>{registration.emergencyContact.name}</strong>
            )}
          </div>

          <div className="detail-row">
            <span>Relationship</span>
            {isEditingEmergencyContact ? (
              <input
                type="text"
                value={editEmergencyContact.relationship}
                onChange={(event) =>
                  setEditEmergencyContact({
                    ...editEmergencyContact,
                    relationship: event.target.value,
                  })
                }
              />
            ) : (
              <strong>{registration.emergencyContact.relationship}</strong>
            )}
          </div>

          <div className="detail-row">
            <span>Phone</span>
            {isEditingEmergencyContact ? (
              <input
                type="text"
                value={editEmergencyContact.phone}
                onChange={(event) =>
                  setEditEmergencyContact({
                    ...editEmergencyContact,
                    phone: event.target.value,
                  })
                }
              />
            ) : (
              <strong>{registration.emergencyContact.phone}</strong>
            )}
          </div>

          {isEditingEmergencyContact && (
            <div className="edit-actions">
              <button
                type="button"
                onClick={async () => {
                  const updatedRegistration = {
                    ...registration,
                    emergencyContact: {
                      ...registration.emergencyContact,
                      ...editEmergencyContact,
                    },
                  };

                  await dispatch(
                    updateRegistration({
                      tripId,
                      travelerNumber: registration.travelerNumber,
                      registration: updatedRegistration,
                    }),
                  ).unwrap();

                  setIsEditingEmergencyContact(false);
                }}
              >
                Save
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditEmergencyContact({
                    name: registration.emergencyContact.name || "",
                    relationship:
                      registration.emergencyContact.relationship || "",
                    phone: registration.emergencyContact.phone || "",
                  });

                  setIsEditingEmergencyContact(false);
                }}
              >
                Cancel
              </button>
            </div>
          )}
        </section>
        <section className="details-section">
          <div className="details-section-header">
            <h2>Address</h2>

            <button
              type="button"
              onClick={() => {
                setEditAddress({
                  street: registration.address.street || "",
                  city: registration.address.city || "",
                  state: registration.address.state || "",
                  zipCode: registration.address.zipCode || "",
                });

                setIsEditingAddress(true);
              }}
            >
              Edit
            </button>
          </div>

          <div className="detail-row">
            <span>Street</span>

            {isEditingAddress ? (
              <input
                type="text"
                value={editAddress.street}
                onChange={(event) =>
                  setEditAddress({
                    ...editAddress,
                    street: event.target.value,
                  })
                }
              />
            ) : (
              <strong>{registration.address.street}</strong>
            )}
          </div>

          <div className="detail-row">
            <span>City</span>

            {isEditingAddress ? (
              <input
                type="text"
                value={editAddress.city}
                onChange={(event) =>
                  setEditAddress({
                    ...editAddress,
                    city: event.target.value,
                  })
                }
              />
            ) : (
              <strong>{registration.address.city}</strong>
            )}
          </div>

          <div className="detail-row">
            <span>State</span>

            {isEditingAddress ? (
              <input
                type="text"
                value={editAddress.state}
                onChange={(event) =>
                  setEditAddress({
                    ...editAddress,
                    state: event.target.value,
                  })
                }
              />
            ) : (
              <strong>{registration.address.state}</strong>
            )}
          </div>

          <div className="detail-row">
            <span>ZIP Code</span>

            {isEditingAddress ? (
              <input
                type="text"
                value={editAddress.zipCode}
                onChange={(event) =>
                  setEditAddress({
                    ...editAddress,
                    zipCode: event.target.value,
                  })
                }
              />
            ) : (
              <strong>{registration.address.zipCode}</strong>
            )}
          </div>
          {isEditingAddress && (
            <div className="address-edit-actions">
              <button type="button" onClick={handleSaveAddress}>
                Save
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditAddress({
                    street: registration.address.street || "",
                    city: registration.address.city || "",
                    state: registration.address.state || "",
                    zipCode: registration.address.zipCode || "",
                  });

                  setIsEditingAddress(false);
                }}
              >
                Cancel
              </button>
            </div>
          )}
        </section>

        <section className="details-section">
          <div className="details-section-header">
            <h2>Special Requirements</h2>

            <button
              type="button"
              onClick={() => {
                setEditSpecialRequirements({
                  accessibility: registration.accessibility || "",
                  dietaryRequirements: registration.dietaryRequirements || "",
                });

                setIsEditingSpecialRequirements(true);
              }}
            >
              Edit
            </button>
          </div>

          <div className="detail-row">
            <span>Accessibility</span>
            {isEditingSpecialRequirements ? (
              <input
                type="text"
                value={editSpecialRequirements.accessibility}
                onChange={(event) =>
                  setEditSpecialRequirements({
                    ...editSpecialRequirements,
                    accessibility: event.target.value,
                  })
                }
              />
            ) : (
              <strong>{registration.accessibility}</strong>
            )}
          </div>

          <div className="detail-row">
            <span>Dietary Requirements</span>
            {isEditingSpecialRequirements ? (
              <input
                type="text"
                value={editSpecialRequirements.dietaryRequirements}
                onChange={(event) =>
                  setEditSpecialRequirements({
                    ...editSpecialRequirements,
                    dietaryRequirements: event.target.value,
                  })
                }
              />
            ) : (
              <strong>{registration.dietaryRequirements}</strong>
            )}
          </div>
          {isEditingSpecialRequirements && (
            <div className="edit-actions">
              <button
                type="button"
                onClick={async () => {
                  const updatedRegistration = {
                    ...registration,
                    ...editSpecialRequirements,
                  };

                  await dispatch(
                    updateRegistration({
                      tripId,
                      travelerNumber: registration.travelerNumber,
                      registration: updatedRegistration,
                    }),
                  ).unwrap();

                  setIsEditingSpecialRequirements(false);
                }}
              >
                Save
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditSpecialRequirements({
                    accessibility: registration.accessibility || "",
                    dietaryRequirements: registration.dietaryRequirements || "",
                  });

                  setIsEditingSpecialRequirements(false);
                }}
              >
                Cancel
              </button>
            </div>
          )}
        </section>
        <section className="details-section">
          <div className="details-section-header">
            <h2>Trip Selections</h2>

            {!isEditingSelections && (
              <button
                disabled={
                  isSavingSelections ||
                  isUpdatingActivation ||
                  (isInactive && !hasActivityReservations)
                }
                type="button"
                onClick={() => {
                  setEditSelections(registration.activities ?? []);

                  setIsEditingSelections(true);
                }}
              >
                Edit
              </button>
            )}
          </div>

          {isEditingSelections ? (
            <div className="selection-edit-list">
              {availableSelections.map((selection) => (
                <div key={selection.id}>
                  <div className="selection-edit-content">
                    <strong>
                      {selection.type}: {selection.name}
                    </strong>

                    <div className="selection-session-list">
                      {selection.sessions.map((session) => {
                        const isOriginallyReserved = (
                          registration.activities ?? []
                        ).some(
                          (activity) =>
                            activity.activityId === selection.id &&
                            activity.sessionId === session.id,
                        );

                        const isSelected = editSelections.some(
                          (activity) =>
                            activity.activityId === selection.id &&
                            activity.sessionId === session.id,
                        );

                        const isFull =
                          (session.reservedCount ?? 0) >= session.maxCapacity;

                        return (
                          <label className="selection-session" key={session.id}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              disabled={
                                isSavingSelections ||
                                isUpdatingActivation ||
                                (isInactive && !isOriginallyReserved) ||
                                (!isOriginallyReserved &&
                                  !isSelected &&
                                  (!session.active || isFull))
                              }
                              onChange={() => {
                                setEditSelections((currentSelections) => {
                                  const alreadySelected =
                                    currentSelections.some(
                                      (activity) =>
                                        activity.activityId === selection.id &&
                                        activity.sessionId === session.id,
                                    );

                                  if (alreadySelected) {
                                    return currentSelections.filter(
                                      (activity) =>
                                        !(
                                          activity.activityId ===
                                            selection.id &&
                                          activity.sessionId === session.id
                                        ),
                                    );
                                  }

                                  return [
                                    ...currentSelections,
                                    {
                                      activityId: selection.id,
                                      type: selection.type,
                                      name: selection.name,
                                      sessionId: session.id,
                                    },
                                  ];
                                });
                              }}
                            />

                            <span>
                              {formatSessionDateTime(
                                session.date,
                                session.time,
                              )}
                            </span>

                            <span>
                              {!session.active
                                ? "Unavailable"
                                : isFull
                                  ? "Full"
                                  : `${session.maxCapacity - (session.reservedCount ?? 0)} spots left`}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ))}
              <div className="selection-edit-actions">
                <button
                  type="button"
                  onClick={handleSaveSelections}
                  disabled={isSavingSelections}
                >
                  {isSavingSelections ? "Saving..." : "Save"}
                </button>
                <button
                  type="button"
                  disabled={isSavingSelections}
                  onClick={() => {
                    setEditSelections([]);

                    setIsEditingSelections(false);
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (registration.activities ?? []).length > 0 ? (
            registration.activities.map((activity) => {
              const selectedActivity = availableSelections.find(
                (selection) => selection.id === activity.activityId,
              );

              const selectedSession = selectedActivity?.sessions.find(
                (session) => session.id === activity.sessionId,
              );

              return (
                <div
                  className="detail-row"
                  key={`${activity.activityId}-${activity.sessionId}`}
                >
                  <span>{activity.type}</span>

                  <div className="selection-display-content">
                    <strong>{activity.name}</strong>

                    {selectedSession && (
                      <span>
                        {formatSessionDateTime(
                          selectedSession.date,
                          selectedSession.time,
                        )}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <p>No trip selections.</p>
          )}
        </section>

        <RegistrationActivationPanel
          registration={registration}
          onDeactivate={() => handleActivationChange(false)}
          onReactivate={() => handleActivationChange(true)}
          isSubmitting={isUpdatingActivation}
          error={activationError}
        />
      </div>
    </main>
  );
};

export default RegistrationDetails;
