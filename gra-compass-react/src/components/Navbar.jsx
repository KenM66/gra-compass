import { Link } from "react-router-dom";
import logo from "../assets/the_gra_group_logo.jpg";
import "../styles/Navbar.css";

const Navbar = ({ setIsAuthenticated }) => {
  const handleLogout = () => {
    sessionStorage.removeItem("isAuthenticated");
    setIsAuthenticated(false);
  };

  return (
    <nav className="navbar">
      <Link
        to="/"
        className="navbar-brand"
        aria-label="GRA Compass"
      >
        <img src={logo} alt="The GRA Group" className="navbar-logo" />
        <span>GRA Compass</span>
      </Link>

      <div className="navbar-links">
        <Link to="/">Dashboard</Link>
        <Link to="/reports">Reports</Link>
        <Link to="/settings">Settings</Link>
        <button type="button" onClick={handleLogout}>
          Logout
        </button>
      </div>
    </nav>
  );
};

export default Navbar;
