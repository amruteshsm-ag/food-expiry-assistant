import { useEffect, useState } from "react";
import { getHealth } from "./services/api";

function App() {
  const [message, setMessage] = useState("Checking server...");

  useEffect(() => {
    getHealth()
      .then((data) => setMessage(data.message))
      .catch(() => setMessage("Could not reach the server"));
  }, []);

  return (
    <div style={{ padding: "2rem" }}>
      <h1>Food Expiry Prioritization Assistant</h1>
      <p>Server status: {message}</p>
    </div>
  );
}

export default App;