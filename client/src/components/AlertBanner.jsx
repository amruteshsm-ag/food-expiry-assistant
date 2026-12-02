import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { getDashboard, DATA_CHANGED_EVENT } from "../services/api";
import "./AlertBanner.css";

function AlertBanner() {
  const { pathname } = useLocation();
  const [counts, setCounts] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Load the numbers again whenever something is saved, edited or deleted.
  useEffect(() => {
    function handleChange() {
      setReloadKey((key) => key + 1);
    }
    window.addEventListener(DATA_CHANGED_EVENT, handleChange);
    return () => window.removeEventListener(DATA_CHANGED_EVENT, handleChange);
  }, []);

  // Also load them when the person moves to another page.
  useEffect(() => {
    let cancelled = false;

    // days=1 keeps the request small. The banner only needs the item counts.
    getDashboard(1)
      .then((data) => {
        if (cancelled) return;
        setCounts({
          discard: data.items.byUrgency.DISCARD,
          useToday: data.items.byUrgency.USE_TODAY,
          check: data.items.needVerification,
        });
      })
      .catch(() => {
        // The pages show their own error messages, so the banner just hides.
        if (!cancelled) setCounts(null);
      });

    return () => {
      cancelled = true;
    };
  }, [pathname, reloadKey]);

  if (!counts) return null;

  const { discard, useToday, check } = counts;
  if (discard + useToday + check === 0) return null;

  // An item can be in more than one group, so the groups are listed
  // separately and never added together.
  const parts = [];
  if (discard > 0) parts.push(`${discard} to discard`);
  if (useToday > 0) parts.push(`${useToday} to use today`);
  if (check > 0) parts.push(`${check} to check before use`);

  const urgent = discard > 0 || useToday > 0;

  return (
    <div
      className={`alert-banner ${urgent ? "alert-banner-urgent" : "alert-banner-warning"}`}
      role="status"
    >
      <div className="alert-banner-inner">
        <p className="alert-banner-text">
          <span aria-hidden="true">⚠ </span>
          <strong>Needs attention:</strong> {parts.join(" · ")}
        </p>
        {pathname !== "/inventory" && (
          <Link to="/inventory">Open the inventory</Link>
        )}
      </div>
    </div>
  );
}

export default AlertBanner;