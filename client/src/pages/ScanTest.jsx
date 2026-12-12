import { useState } from "react";
import DateScanner from "../components/DateScanner";
import { formatDate } from "../utils/format";

// A temporary page for trying the scanner. It is removed in the next step.
function ScanTest() {
  const [date, setDate] = useState("");

  return (
    <section>
      <h1>Scan test</h1>
      <p className="page-intro">Try the date scanner here with a photo or a screenshot.</p>
      <DateScanner onDate={setDate} />
      <p className="message" role="status" style={{ marginTop: "1rem" }}>
        {date ? `Date filled in: ${formatDate(date)} (${date})` : "No date chosen yet."}
      </p>
    </section>
  );
}

export default ScanTest;