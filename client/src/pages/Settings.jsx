import { useEffect, useId, useRef, useState } from "react";
import { getRules, updateRules } from "../services/api";
import "../components/FoodForm.css";
import "./Settings.css";

// These limits match the ones on the server (server/utils/ruleValidation.js).
const LIMITS = {
  grace_days: { min: 0, max: 7 },
  donate_min_days: { min: 0, max: 365 },
  max_fridge_days: { min: 1, max: 14 },
};
const FIELDS = ["grace_days", "donate_min_days", "max_fridge_days"];
const MAX_RULES = 50;
const MAX_CATEGORY_LENGTH = 50;

/** Turns a rule from the server into the text values the inputs use. */
function toEditable(rule) {
  const values = {
    grace_days: String(rule.grace_days),
    donate_min_days: String(rule.donate_min_days),
    max_fridge_days: String(rule.max_fridge_days ?? ""),
  };
  return { category: rule.category, ...values, isNew: false, saved: values };
}

/** True when a rule is new or differs from what is saved on the server. */
function isChanged(rule) {
  if (rule.isNew) return true;
  return FIELDS.some((field) => rule[field] !== rule.saved[field]);
}

function parseWhole(text) {
  const trimmed = text.trim();
  return /^\d+$/.test(trimmed) ? Number(trimmed) : NaN;
}

/** Adds a message to errors when one field of a rule is not valid. */
function checkField(rule, field, errors) {
  const { min, max } = LIMITS[field];
  const text = rule[field].trim();

  // An empty fridge limit means "no limit"
  if (field === "max_fridge_days" && text === "") return;

  const number = parseWhole(text);
  if (!Number.isInteger(number) || number < min || number > max) {
    errors[field] = `Enter a whole number from ${min} to ${max}.`;
  }
}

/** The shape the server expects. */
function toPayload(rule) {
  const fridge = rule.max_fridge_days.trim();
  return {
    category: rule.category,
    grace_days: parseWhole(rule.grace_days),
    donate_min_days: parseWhole(rule.donate_min_days),
    max_fridge_days: fridge === "" ? null : parseWhole(fridge),
  };
}

function Settings() {
  const baseId = useId();
  const listRef = useRef(null);
  const newNameRef = useRef(null);

  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [rules, setRules] = useState([]);
  const [errors, setErrors] = useState({}); // keys look like "2.grace_days"
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [focusRequest, setFocusRequest] = useState(0);
  const [newName, setNewName] = useState("");
  const [newNameError, setNewNameError] = useState("");

  useEffect(() => {
    let cancelled = false;

    getRules()
      .then((data) => {
        if (cancelled) return;
        setRules(data.rules.map(toEditable));
        setStatus("ready");
      })
      .catch((error) => {
        if (cancelled) return;
        setLoadError(error.message);
        setStatus("error");
      });

    // If the page is closed before the answer arrives, ignore the answer.
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  // After an error appears, move the cursor to the first field with a problem.
  useEffect(() => {
    if (focusRequest === 0) return;
    const firstInvalid = listRef.current?.querySelector('[aria-invalid="true"]');
    if (firstInvalid) firstInvalid.focus();
  }, [focusRequest]);

  function retry() {
    setStatus("loading");
    setReloadKey((key) => key + 1);
  }

  function handleChange(index, field, value) {
    setRules((current) =>
      current.map((rule, i) => (i === index ? { ...rule, [field]: value } : rule))
    );
    // Clear the error of a field as soon as the person edits it
    setErrors((current) => {
      const next = { ...current };
      delete next[`${index}.${field}`];
      return next;
    });
    setNotice("");
  }

  function handleReset() {
    setRules((current) =>
      current
        .filter((rule) => !rule.isNew)
        .map((rule) => ({ ...rule, ...rule.saved }))
    );
    setErrors({});
    setFormError("");
    setNotice("");
  }

  function handleAddCategory(event) {
    event.preventDefault();
    const name = newName.trim();

    let problem = "";
    if (!name) {
      problem = "Enter a category name.";
    } else if (name.length > MAX_CATEGORY_LENGTH) {
      problem = `The name must be ${MAX_CATEGORY_LENGTH} characters or fewer.`;
    } else if (
      rules.some((rule) => rule.category.trim().toLowerCase() === name.toLowerCase())
    ) {
      problem = "This category already exists.";
    } else if (rules.length >= MAX_RULES) {
      problem = `You can have at most ${MAX_RULES} categories.`;
    }

    if (problem) {
      setNewNameError(problem);
      newNameRef.current?.focus();
      return;
    }

    // A new category starts with strict values. Change them before saving if needed.
    setRules((current) => [
      ...current,
      {
        category: name,
        grace_days: "0",
        donate_min_days: "2",
        max_fridge_days: "",
        isNew: true,
        saved: null,
      },
    ]);
    setNewName("");
    setNewNameError("");
    setNotice("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    setFormError("");
    setNotice("");

    // Only the rules that changed are checked and sent.
    const sentIndexes = [];
    const clientErrors = {};
    rules.forEach((rule, index) => {
      if (!isChanged(rule)) return;
      sentIndexes.push(index);
      const ruleErrors = {};
      FIELDS.forEach((field) => checkField(rule, field, ruleErrors));
      for (const [field, message] of Object.entries(ruleErrors)) {
        clientErrors[`${index}.${field}`] = message;
      }
    });

    if (sentIndexes.length === 0) {
      setFormError("Nothing has changed.");
      return;
    }

    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      setFormError("Please fix the problems marked below.");
      setFocusRequest((count) => count + 1);
      return;
    }

    const payload = sentIndexes.map((index) => toPayload(rules[index]));

    setSaving(true);
    try {
      const data = await updateRules(payload);
      setRules(data.rules.map(toEditable));
      setErrors({});
      setNotice(
        `Saved ${payload.length} ${payload.length === 1 ? "rule" : "rules"}. ` +
          "The new values apply to every item straight away."
      );
    } catch (error) {
      // The server numbers the rules it received (rules[0], rules[1]...).
      // Map those numbers back to the cards on this page.
      const fieldErrors = {};
      let general = "";
      for (const [key, message] of Object.entries(error.errors || {})) {
        const match = /^rules\[(\d+)\]\.(\w+)$/.exec(key);
        const cardIndex = match ? sentIndexes[Number(match[1])] : undefined;
        if (cardIndex !== undefined && FIELDS.includes(match[2])) {
          fieldErrors[`${cardIndex}.${match[2]}`] = message;
        } else if (!general) {
          general = message;
        }
      }
      setErrors(fieldErrors);

      if (Object.keys(fieldErrors).length > 0) {
        setFormError("Please fix the problems marked below.");
        setFocusRequest((count) => count + 1);
      } else {
        setFormError(general || error.message);
      }
    } finally {
      setSaving(false);
    }
  }

  const changedCount = rules.filter(isChanged).length;

  function renderField(rule, index, field, label, hint) {
    const id = `${baseId}-${index}-${field}`;
    const error = errors[`${index}.${field}`];
    const describedBy = [`${id}-hint`, error ? `${id}-error` : ""]
      .filter(Boolean)
      .join(" ");

    return (
      <div className="form-field">
        <label htmlFor={id}>{label}</label>
        <input
          id={id}
          type="number"
          min={LIMITS[field].min}
          max={LIMITS[field].max}
          step="1"
          inputMode="numeric"
          value={rule[field]}
          onChange={(event) => handleChange(index, field, event.target.value)}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedBy}
        />
        <span className="form-hint" id={`${id}-hint`}>
          {hint}
        </span>
        {error && (
          <span className="field-error" id={`${id}-error`}>
            {error}
          </span>
        )}
      </div>
    );
  }

  return (
    <section>
      <h1>Settings</h1>
      <p className="page-intro">
        Category rules decide how the app ranks each kind of food.
      </p>

      <div className="settings-warning" role="note">
        <p>
          <strong>Read this before changing anything.</strong>
        </p>
        <p>
          These numbers are the app's own settings, not food-safety rules. A
          grace period must never be used to treat food as safe after a safety
          limit. Check every value against your local food-safety authority's
          guidance and the requirements of the food bank you donate to.
          Changes apply to every item straight away.
        </p>
      </div>

      <div className="card settings-help">
        <h2 className="settings-heading">What the three numbers mean</h2>
        <dl>
          <div>
            <dt>Grace days</dt>
            <dd>
              How many days after the date on the pack an item is shown as
              "Use today" (with a reminder to check it carefully) instead of
              "Discard". It is a quality allowance only and never overrides a
              fridge limit. Keep it at 0 for high-risk foods.
            </dd>
          </div>
          <div>
            <dt>Days left needed to donate</dt>
            <dd>
              The app only suggests donating a sealed item when at least this
              many days remain. This is the app's own policy. The receiving
              food bank's rules and local law come first.
            </dd>
          </div>
          <div>
            <dt>Fridge limit (days)</dt>
            <dd>
              The most days an item of this category should stay in the fridge.
              It uses the "date it went into the fridge" on each item. Past the
              limit, the item is marked Discard whatever the date on the pack
              says. Leave it empty if the category has no limit.
            </dd>
          </div>
        </dl>
        <p className="form-hint">
          An item whose category has no rule gets the strictest default: no
          grace days and no donation suggestion.
        </p>
      </div>

      {status === "loading" && (
        <p className="message" role="status">
          Loading the rules...
        </p>
      )}

      {status === "error" && (
        <div className="message message-error" role="alert">
          <p>{loadError}</p>
          <button type="button" className="button" onClick={retry}>
            Try again
          </button>
        </div>
      )}

      {status === "ready" && (
        <>
          <h2 className="settings-heading">Category rules</h2>

          {notice && (
            <p className="message message-success" role="status">
              {notice}
            </p>
          )}

          <form onSubmit={handleSubmit} noValidate>
            {rules.length === 0 ? (
              <p className="message">
                No category rules yet. Add your first category below.
              </p>
            ) : (
              <ul className="rule-grid" ref={listRef}>
                {rules.map((rule, index) => (
                  <li key={rule.category}>
                    <div
                      className="rule-card card"
                      role="group"
                      aria-labelledby={`${baseId}-${index}-title`}
                    >
                      <h3
                        className="rule-card-title"
                        id={`${baseId}-${index}-title`}
                      >
                        {rule.category}
                        {rule.isNew && <span className="rule-tag">New</span>}
                        {!rule.isNew && isChanged(rule) && (
                          <span className="rule-tag">Changed</span>
                        )}
                      </h3>
                      {renderField(rule, index, "grace_days", "Grace days", "0 to 7")}
                      {renderField(
                        rule,
                        index,
                        "donate_min_days",
                        "Days left needed to donate",
                        "0 to 365"
                      )}
                      {renderField(
                        rule,
                        index,
                        "max_fridge_days",
                        "Fridge limit (days)",
                        "Optional. Leave empty for no limit. 1 to 14."
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {formError && (
              <p className="message message-error" role="alert">
                {formError}
              </p>
            )}

            <div className="settings-actions">
              <p aria-live="polite">
                {changedCount === 0
                  ? "No unsaved changes."
                  : `${changedCount} unsaved ${changedCount === 1 ? "change" : "changes"}.`}
              </p>
              <div className="settings-buttons">
                <button
                  type="submit"
                  className="button"
                  disabled={saving || changedCount === 0}
                >
                  {saving
                    ? "Saving..."
                    : changedCount > 0
                      ? `Save changes (${changedCount})`
                      : "Save changes"}
                </button>
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={handleReset}
                  disabled={saving || changedCount === 0}
                >
                  Discard changes
                </button>
              </div>
            </div>
          </form>

          <form
            className="card add-category"
            onSubmit={handleAddCategory}
            noValidate
          >
            <h2 className="settings-heading">Add a category</h2>
            <div className="add-category-row">
              <div className="form-field">
                <label htmlFor={`${baseId}-new-name`}>Category name</label>
                <input
                  id={`${baseId}-new-name`}
                  ref={newNameRef}
                  type="text"
                  maxLength={MAX_CATEGORY_LENGTH}
                  autoComplete="off"
                  value={newName}
                  onChange={(event) => {
                    setNewName(event.target.value);
                    setNewNameError("");
                  }}
                  aria-invalid={newNameError ? "true" : undefined}
                  aria-describedby={
                    newNameError ? `${baseId}-new-name-error` : undefined
                  }
                />
                {newNameError && (
                  <span className="field-error" id={`${baseId}-new-name-error`}>
                    {newNameError}
                  </span>
                )}
              </div>
              <button type="submit" className="button button-secondary">
                Add category
              </button>
            </div>
            <p className="form-hint">
              A new category starts with strict values (no grace days, 2 days
              left needed to donate, no fridge limit). Change them if needed,
              then choose Save changes.
            </p>
          </form>
        </>
      )}
    </section>
  );
}

export default Settings;