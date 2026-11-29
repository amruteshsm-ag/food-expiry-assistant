import { useEffect, useState } from "react";
import { getHealth } from "../services/api";

function Dashboard() {
  const [serverStatus, setServerStatus] = useState("Checking server...");

  useEffect(() => {
    getHealth()
      .then((data) => setServerStatus(data.message))
      .catch(() => setServerStatus("Could not reach the server"));
  }, []);

  return (
    <section>
      <h1>Dashboard</h1>
      <p className="page-intro">
        Totals, items expiring this week and food saved will appear here.
      </p>
      <div className="card">
        <strong>Server status:</strong> {serverStatus}
      </div>
    </section>
  );
}

export default Dashboard;