import { NavLink } from "react-router-dom";

function Navbar() {
  return (
    <header className="navbar">
      <div className="navbar-inner">
        <span className="navbar-brand">Food Expiry Assistant</span>
        <nav className="navbar-links" aria-label="Main">
          <NavLink to="/" end>
            Dashboard
          </NavLink>
          <NavLink to="/inventory">Inventory</NavLink>
          <NavLink to="/settings">Settings</NavLink>
        </nav>
      </div>
    </header>
  );
}

export default Navbar;