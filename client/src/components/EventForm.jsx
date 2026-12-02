import { useEffect, useId, useRef, useState } from "react";
import { recordEvent } from "../services/api";
import "./FoodForm.css";

const EVENT_OPTIONS = [
  { value: "EATEN", label: "Eaten" },
  { value: "DONATED", label: "Donated" },
  { value: "WASTED", label: "Wasted" },
];

function EventForm({ item, onSaved, onCancel }) {
  const baseId = useId();
  const formRef = useRef(null);
  const left = Number(item.quantity);

  const [eventType, setEventType] = useState("");
  const [quantity, setQuantity] = useState(String(Math.min(1, left)));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [focusRequest, setFocusRequest] = useState(0);

  // After an error appears, move the cursor to the first field with a problem.
  useEffect(() => {
    if (focusRequest === 0) return;
    const firstInvalid = formRef.current?.querySelector(
      '[data-invalid="true"], [aria-invalid="true"]'
    );
    if (firstInvalid) firstInvalid.focus();
  }, [focusRequest]);

  function clearError(field) {
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function handleTypeChange(event) {
    setEventType(event.target.value);
    clearError("event_type");
  }

  function handleQuantityChange(event) {
    setQuantity(event.target.value);
    clearError("quantity");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    setFormError("");

    const amount = Number(quantity);
    const clientErrors = {};

    if (!eventType) {
      clientErrors.event_type = "Choose what happened to it.";
    }
    if (quantity.trim() === "" || !Number.isFinite(amount) || amount <= 0) {
      clientErrors.quantity = "Enter a quantity greater than 0.";
    } else if (amount > left) {
      clientErrors.quantity = `Only ${left} ${item.unit} left.`;
    }

    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      setFormError("Please fix the problems marked below.");
      setFocusRequest((count) => count + 1);
      return;
    }

    setSaving(true);
    try {
      const data = await recordEvent(item.id, {
        event_type: eventType,
        quantity: amount,
      });
      onSaved(data);
    } catch (error) {
      const fieldErrors = {};
      if (error.errors && error.errors.event_type) {
        fieldErrors.event_type = error.errors.event_type;
      }
      if (error.errors && error.errors.quantity) {
        fieldErrors.quantity = error.errors.quantity;
      }
      setErrors(fieldErrors);

      if (Object.keys(fieldErrors).length > 0) {
        setFormError("Please fix the problems marked below.");
        setFocusRequest((count) => count + 1);
      } else {
        setFormError((error.errors && error.errors.body) || error.message);
      }
      setSaving(false);
    }
  }

  const typeErrorId = `${baseId}-type-error`;
  const quantityId = `${baseId}-quantity`;
  const quantityHintId = `${quantityId}-hint`;
  const quantityErrorId = `${quantityId}-error`;

  return (
    <form
      className="food-form card"
      onSubmit={handleSubmit}
      noValidate
      ref={formRef}
    >
      <h2 className="form-title">Record use: {item.name}</h2>

      <div className="form-stack">
        <fieldset className="form-fieldset">
          <legend>
            What happened to it?<span aria-hidden="true"> *</span>
          </legend>
          <div className="radio-group">
            {EVENT_OPTIONS.map((option, index) => (
              <label key={option.value} className="radio-option">
                <input
                  type="radio"
                  name="event_type"
                  value={option.value}
                  checked={eventType === option.value}
                  onChange={handleTypeChange}
                  data-invalid={index === 0 && errors.event_type ? "true" : undefined}
                  aria-describedby={errors.event_type ? typeErrorId : undefined}
                />
                {option.label}
              </label>
            ))}
          </div>
          <span className="form-hint">
            Eaten and donated count as food saved. Wasted counts as waste.
          </span>
          {errors.event_type && (
            <span className="field-error" id={typeErrorId}>
              {errors.event_type}
            </span>
          )}
        </fieldset>

        <div className="form-field">
          <label htmlFor={quantityId}>
            Quantity ({item.unit})<span aria-hidden="true"> *</span>
          </label>
          <input
            id={quantityId}
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={quantity}
            onChange={handleQuantityChange}
            aria-required="true"
            aria-invalid={errors.quantity ? "true" : undefined}
            aria-describedby={
              errors.quantity ? `${quantityHintId} ${quantityErrorId}` : quantityHintId
            }
          />
          <span className="form-hint" id={quantityHintId}>
            {left} {item.unit} left.
          </span>
          {errors.quantity && (
            <span className="field-error" id={quantityErrorId}>
              {errors.quantity}
            </span>
          )}
        </div>
      </div>

      {formError && (
        <p className="message message-error" role="alert">
          {formError}
        </p>
      )}

      <div className="form-actions">
        <button type="submit" className="button" disabled={saving}>
          {saving ? "Saving..." : "Record"}
        </button>
        <button
          type="button"
          className="button button-secondary"
          onClick={onCancel}
          disabled={saving}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

export default EventForm;