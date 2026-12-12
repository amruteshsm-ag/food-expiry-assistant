import { useEffect, useRef, useState } from "react";
import { readTextFromImage } from "../utils/scanDate";
import { parseOcrDate } from "../services/api";
import { formatDate } from "../utils/format";
import "./DateScanner.css";

const CONFIDENCE_TEXT = {
  high: "It was found after an expiry word such as EXP or BEST BEFORE.",
  medium: "Only one date was found, and it has no expiry word next to it.",
  low: "Several dates were found and none has an expiry word. Check carefully.",
};

function describeProgress(message) {
  if (!message || typeof message.status !== "string") return "";
  if (message.status === "recognizing text") {
    return `Reading the photo... ${Math.round((message.progress || 0) * 100)}%`;
  }
  return "Loading the text reader (the first time takes a while)...";
}

/** Takes a photo of a pack, finds the expiry date and asks the person to confirm it. */
function DateScanner({ onDate }) {
  const inputRef = useRef(null);
  const [phase, setPhase] = useState("idle"); // idle, working, done, error
  const [progress, setProgress] = useState("");
  const [preview, setPreview] = useState("");
  const [readText, setReadText] = useState("");
  const [result, setResult] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [chosen, setChosen] = useState("");

  // Free the memory used by the preview picture
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  async function handleFile(event) {
    const file = event.target.files && event.target.files[0];
    event.target.value = ""; // lets the same photo be chosen again
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setPhase("error");
      setErrorMessage("Please choose a photo (an image file).");
      return;
    }

    setPreview(URL.createObjectURL(file));
    setChosen("");
    setResult(null);
    setReadText("");
    setPhase("working");
    setProgress("Starting...");

    try {
      const text = await readTextFromImage(file, (message) =>
        setProgress(describeProgress(message))
      );
      setReadText(text);

      if (!text.trim()) {
        setResult({ best: null, candidates: [] });
      } else {
        setProgress("Finding the date...");
        setResult(await parseOcrDate(text));
      }
      setPhase("done");
    } catch (error) {
      setErrorMessage(error.message);
      setPhase("error");
    }
  }

  function choose(date) {
    setChosen(date);
    onDate(date);
  }

  const best = result && result.best;
  const others = result
    ? result.candidates.filter((item) => !best || item.date !== best.date)
    : [];

  return (
    <div className="date-scanner">
      <div className="scanner-row">
        <button
          type="button"
          className="button button-secondary"
          onClick={() => inputRef.current && inputRef.current.click()}
          disabled={phase === "working"}
        >
          {phase === "working" ? "Reading..." : "Scan date from photo"}
        </button>
        <input
          ref={inputRef}
          className="scanner-file"
          type="file"
          accept="image/*"
          onChange={handleFile}
          tabIndex={-1}
          aria-label="Choose a photo of the expiry date"
        />
        {preview && (
          <img className="scanner-preview" src={preview} alt="The photo you chose" />
        )}
      </div>

      <p className="form-hint">
        Take a close, bright, flat photo of just the date. The photo stays in your browser.
      </p>

      <div role="status" aria-live="polite">
        {phase === "working" && <p>{progress}</p>}
      </div>

      {phase === "error" && (
        <p className="message message-error" role="alert">
          {errorMessage}
        </p>
      )}

      {phase === "done" && best && (
        <div className="scanner-result">
          <p>
            We read: <strong>{formatDate(best.date)}</strong>
          </p>
          <p>{CONFIDENCE_TEXT[best.confidence]}</p>
          {best.monthOnly && (
            <p>Only a month and year were printed, so the last day of the month is used.</p>
          )}
          <p>Check it against the pack before you use it.</p>
          <div className="form-actions">
            <button type="button" className="button" onClick={() => choose(best.date)}>
              {chosen === best.date ? "Date filled in" : "Use this date"}
            </button>
          </div>
        </div>
      )}

      {phase === "done" && !best && (
        <p className="scanner-warning">
          No expiry date was found. Try a closer, brighter photo of just the date, or type it in.
        </p>
      )}

      {phase === "done" && others.length > 0 && (
        <div className="scanner-others">
          <span>Other dates found:</span>
          {others.map((item) => (
            <button
              key={item.date}
              type="button"
              className="button button-secondary button-small"
              onClick={() => choose(item.date)}
            >
              {formatDate(item.date)}
            </button>
          ))}
        </div>
      )}

      {phase === "done" && (
        <details className="scanner-text">
          <summary>Text read from the photo</summary>
          <pre>{readText.trim() || "(nothing was read)"}</pre>
        </details>
      )}
    </div>
  );
}

export default DateScanner;