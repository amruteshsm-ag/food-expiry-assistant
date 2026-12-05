import { NavLink } from "react-router-dom";
import ThemeToggle from "./ThemeToggle";

function Navbar() {
  return (
    <header className="navbar">
      <div className="navbar-inner">
        <span className="navbar-brand">
          <span className="navbar-dot" aria-hidden="true"></span>
          Food Expiry
        </span>
        <div className="navbar-right">
          <nav className="navbar-links" aria-label="Main">
            <NavLink to="/" end>
              Dashboard
            </NavLink>
            <NavLink to="/inventory">Inventory</NavLink>
            <NavLink to="/settings">Settings</NavLink>
          </nav>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

export default Navbar;