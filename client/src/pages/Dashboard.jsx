import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getDashboard } from "../services/api";
import DashboardCard from "../components/DashboardCard";
import WasteChart from "../components/WasteChart";
import {
  formatDate,
  daysLeftText,
  URGENCY_LABELS,
  ACTION_LABELS,
} from "../utils/format";
import { getFoodIcon } from "../utils/foodIcon";
import "./Dashboard.css";

const PERIOD_OPTIONS = [
  { value: 7, label: "Last 7 days" },
  { value: 30, label: "Last 30 days" },
  { value: 90, label: "Last 90 days" },
];

// Same colours as the food cards on the Inventory page
const URGENCY_TONES = {
  USE_TODAY: "red",
  USE_SOON: "orange",
  SAFE: "green",
  DISCARD: "dark",
};

function urgencyClass(urgency) {
  return urgency.toLowerCase().replace(/_/g, "-");
}

function Dashboard() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [chartUnit, setChartUnit] = useState("");

  useEffect(() => {
    let cancelled = false;

    getDashboard(days)
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setError("");
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message);
        setLoading(false);
      });

    // If the page is closed before the answer arrives, ignore the answer.
    return () => {
      cancelled = true;
    };
  }, [days, reloadKey]);

  function changePeriod(event) {
    setLoading(true);
    setDays(Number(event.target.value));
  }

  function retry() {
    setLoading(true);
    setError("");
    setReloadKey((key) => key + 1);
  }

  const items = data ? data.items : null;
  const events = data ? data.events : null;
  const totalEvents = events
    ? events.counts.EATEN + events.counts.DONATED + events.counts.WASTED
    : 0;

  // The chart shows one unit at a time. If the chosen unit has no events
  // in this period, the first unit that has some is used instead.
  const daily = events ? events.daily : [];
  const unitNames = daily.map((series) => series.unit);
  const activeUnit = unitNames.includes(chartUnit)
    ? chartUnit
    : unitNames[0] || "";
  const activeSeries = daily.find((series) => series.unit === activeUnit);

  return (
    <section>
      <h1>Dashboard</h1>
      <p className="page-intro">
        What needs attention now, and how much food you have saved or wasted.
      </p>

      {loading && !data && (
        <p className="message" role="status">
          Loading the dashboard...
        </p>
      )}

      {error && (
        <div className="message message-error" role="alert">
          <p>{error}</p>
          <button type="button" className="button" onClick={retry}>
            Try again
          </button>
        </div>
      )}

      {data && (
        <>
          <p className="item-count">Figures as of {formatDate(data.today)}.</p>

          <h2 className="section-title">Your food right now</h2>
          <ul className="stat-grid">
            <li>
              <DashboardCard
                label="In stock"
                value={items.total}
                hint="Items with some quantity left"
              />
            </li>
            {Object.keys(URGENCY_TONES).map((urgency) => (
              <li key={urgency}>
                <DashboardCard
                  label={URGENCY_LABELS[urgency]}
                  value={items.byUrgency[urgency]}
                  tone={URGENCY_TONES[urgency]}
                />
              </li>
            ))}
          </ul>

          <h2 className="section-title">Needs attention</h2>
          <ul className="stat-grid">
            <li>
              <DashboardCard
                label="Past the date"
                value={items.pastDate}
                tone="red"
                hint="The date on the pack has passed"
              />
            </li>
            <li>
              <DashboardCard
                label="Need checking"
                value={items.needVerification}
                tone="orange"
                hint="Storage details missing. Verify before use"
              />
            </li>
            <li>
              <DashboardCard
                label="Eligible for donation"
                value={items.donationEligible}
                tone="blue"
                hint="Meet the app's donation rules"
              />
            </li>
          </ul>

          <h2 className="section-title">Dates in the next 7 days</h2>
          {items.expiringThisWeek.length === 0 ? (
            <p className="message">
              No item reaches the date on its pack in the next 7 days.
            </p>
          ) : (
            <ul className="week-list">
              {items.expiringThisWeek.map((item) => (
                <li key={item.id} className="week-item">
                  <span className="week-icon" aria-hidden="true">
                    {getFoodIcon(item)}
                  </span>
                  <div className="week-main">
                    <p className="week-name">{item.name}</p>
                    <p className="week-meta">
                      {item.category} · {item.quantity} {item.unit}
                    </p>
                    <p className="week-meta">
                      {daysLeftText(item.daysLeft)} (date on pack:{" "}
                      {formatDate(item.expiry_date)})
                    </p>
                  </div>
                  <div className="week-badges">
                    <span className={`badge badge-${urgencyClass(item.urgency)}`}>
                      {URGENCY_LABELS[item.urgency]}
                    </span>
                    {item.action && item.action !== "DISCARD" && (
                      <span className="badge badge-action">
                        {ACTION_LABELS[item.action]}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="week-link">
            <Link to="/inventory">Open the inventory</Link> to edit an item or
            record use.
          </p>

          <div className="section-header">
            <h2 className="section-title">Food saved and wasted</h2>
            <div className="period-field">
              <label htmlFor="dashboard-period">Period</label>
              <select
                id="dashboard-period"
                value={days}
                onChange={changePeriod}
              >
                {PERIOD_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loading && (
            <p className="item-count" role="status">
              Updating...
            </p>
          )}

          {totalEvents === 0 ? (
            <p className="message">
              No use recorded in the last {events.periodDays} days. Choose
              Record use on the Inventory page when you eat, donate or throw
              something away, and the totals will appear here.
            </p>
          ) : (
            <>
              <p className="item-count">
                {totalEvents} {totalEvents === 1 ? "event" : "events"} recorded
                in the last {events.periodDays} days. Saved means eaten plus
                donated.
              </p>
              <div className="table-wrap">
                <table className="data-table">
                  <caption className="visually-hidden">
                    Food eaten, donated, saved and wasted, by unit
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Unit</th>
                      <th scope="col">Eaten</th>
                      <th scope="col">Donated</th>
                      <th scope="col">Saved</th>
                      <th scope="col">Wasted</th>
                    </tr>
                  </thead>
                  <tbody>
                    {events.totals.map((row) => (
                      <tr key={row.unit}>
                        <th scope="row">{row.unit}</th>
                        <td>{row.eaten}</td>
                        <td>{row.donated}</td>
                        <td>{row.saved}</td>
                        <td>{row.wasted}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="stat-hint">
                Amounts are grouped by unit, so litres and pieces are never
                added together.
              </p>

              {activeSeries && (
                <>
                  <div className="chart-header">
                    <h3 className="chart-title">Day by day</h3>
                    {unitNames.length > 1 && (
                      <div className="period-field">
                        <label htmlFor="chart-unit">Unit</label>
                        <select
                          id="chart-unit"
                          value={activeUnit}
                          onChange={(event) => setChartUnit(event.target.value)}
                        >
                          {unitNames.map((name) => (
                            <option key={name} value={name}>
                              {name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                  <WasteChart days={activeSeries.days} unit={activeUnit} />
                  <p className="stat-hint">
                    Fewer red bars over time means less food is being wasted.
                  </p>
                </>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}

export default Dashboard;