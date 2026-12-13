import { useNavigate } from "react-router-dom";
import "../styles/RegistrationCard.css";

const RegistrationCard = ({
  tripId,
  travelerNumber,
  name,
  email,
  bringingGuest,
  isActive = true,
}) => {
  const navigate = useNavigate();
  const isInactive = isActive === false;

  const handleClick = () => {
    navigate(`/trips/${tripId}/registrations/${travelerNumber}`);
  };
  const handleKeyDown = (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleClick();
    }
  };

  return (
    <div
      className={`registration-card${isInactive ? " registration-card-inactive" : ""}`}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
    >
      <h3>
        Traveler #{travelerNumber}
        {isInactive && (
          <span className="registration-deactivated-label">Deactivated</span>
        )}
      </h3>

      <p className="traveler-name">{name}</p>
      <p className="traveler-email">{email}</p>

      <p>
        Bringing Guest: <strong>{bringingGuest ? "Yes" : "No"}</strong>
      </p>
    </div>
  );
};

export default RegistrationCard;
