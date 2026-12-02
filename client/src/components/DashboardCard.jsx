import "./DashboardCard.css";

// tone can be: neutral, red, orange, green, dark or blue
function DashboardCard({ label, value, hint, tone = "neutral" }) {
  return (
    <div className={`stat-card stat-card-${tone}`}>
      <p className="stat-label">{label}</p>
      <p className="stat-value">{value}</p>
      {hint && <p className="stat-hint">{hint}</p>}
    </div>
  );
}

export default DashboardCard;