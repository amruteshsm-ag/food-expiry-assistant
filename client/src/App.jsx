import { useEffect, useRef } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar";
import AlertBanner from "./components/AlertBanner";
import Dashboard from "./pages/Dashboard";
import FoodInventory from "./pages/FoodInventory";
import Settings from "./pages/Settings";
import ScanTest from "./pages/ScanTest";
import NotFound from "./pages/NotFound";

const APP_NAME = "Food Expiry Assistant";
const TITLES = {
  "/": "Dashboard",
  "/inventory": "Inventory",
  "/settings": "Settings",
  "/scan": "Scan test",
};

/** A link at the very top of the page that jumps past the navigation bar. */
function SkipLink() {
  function handleClick(event) {
    event.preventDefault();
    const main = document.getElementById("main");
    if (main) {
      main.focus();
      main.scrollIntoView();
    }
  }

  return (
    <a className="skip-link" href="#main" onClick={handleClick}>
      Skip to main content
    </a>
  );
}

/**
 * The main part of the page. It sets the tab title for the current page.
 * When the person moves to another page, it also moves the keyboard focus
 * here and scrolls to the top.
 */
function MainContent() {
  const { pathname } = useLocation();
  const mainRef = useRef(null);
  const previousPath = useRef(pathname);

  useEffect(() => {
    document.title = `${TITLES[pathname] || "Page not found"} · ${APP_NAME}`;

    // The first time the site opens, nothing has moved, so leave the focus alone.
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;

    mainRef.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <main id="main" className="page" tabIndex={-1} ref={mainRef}>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/inventory" element={<FoodInventory />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/scan" element={<ScanTest />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </main>
  );
}

function App() {
  return (
    <BrowserRouter>
      <SkipLink />
      <div className="app-shell">
        <div className="frame">
          <Navbar />
          <AlertBanner />
          <MainContent />
        </div>
      </div>
    </BrowserRouter>
  );
}

export default App;