import { useEffect, useId, useRef, useState } from "react";
import { createItem, updateItem } from "../services/api";
import "./FoodForm.css";

// These lists match the ones on the server.
const UNITS = ["kg", "g", "litre", "ml", "pieces", "packs"];
const STORAGE_TYPES = ["Fridge", "Freezer", "Pantry"];
const PACKAGE_STATUSES = ["Opened", "Sealed"];

const FIELDS = [
  "name",
  "category",
  "quantity",
  "unit",
  "expiry_date",
  "storage",
  "package_status",
  "stored_on",
];

/** The starting values: empty for a new item, the item's own values when editing. */
function getInitialValues(item, categories) {
  if (!item) {
    return {
      name: "",
      category: "",
      quantity: "",
      unit: "",
      expiry_date: "",
      storage: "",
      package_status: "",
      stored_on: "",
    };
  }

  // Use the spelling from the rules, so "dairy" matches the "Dairy" choice
  const wanted = item.category.trim().toLowerCase();
  const matchingCategory = categories.find(
    (category) => category.trim().toLowerCase() === wanted
  );

  return {
    name: item.name,
    category: matchingCategory || item.category,
    quantity: String(item.quantity),
    unit: item.unit,
    expiry_date: item.expiry_date,
    storage: item.storage,
    package_status: item.package_status,
    stored_on: item.stored_on || "",
  };
}

const MAX_FRIDGE_AGE_DAYS = 30;

function pad(number) {
  return String(number).padStart(2, "0");
}

/** The earliest and latest dates allowed for "went into the fridge" (YYYY-MM-DD). */
function fridgeDateRange() {
  const today = new Date();
  const oldest = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - MAX_FRIDGE_AGE_DAYS
  );
  const toText = (date) =>
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return { min: toText(oldest), max: toText(today) };
}

/** Quick checks before sending. The server checks everything again. */
function validate(values) {
  const errors = {};
  const quantity = Number(values.quantity);

  if (!values.name.trim()) errors.name = "Enter a name.";
  if (!values.category) errors.category = "Choose a category.";
  if (values.quantity.trim() === "" || !Number.isFinite(quantity) || quantity <= 0) {
    errors.quantity = "Enter a quantity greater than 0.";
  }
  if (!values.unit) errors.unit = "Choose a unit.";
  if (!values.expiry_date) errors.expiry_date = "Choose the date on the pack.";
  if (!values.storage) errors.storage = "Choose where it is stored.";
  if (!values.package_status) errors.package_status = "Choose opened or sealed.";

  if (values.stored_on) {
    const { min, max } = fridgeDateRange();
    if (values.stored_on > max) {
      errors.stored_on = "The fridge date cannot be in the future.";
    } else if (values.stored_on < min) {
      errors.stored_on = `The fridge date cannot be more than ${MAX_FRIDGE_AGE_DAYS} days ago. Check the year. If the food really was in the fridge that long, discard it.`;
    }
  }

  return errors;
}

/** A label, the input, a hint and an error message, grouped together. */
function Field({ id, label, required, hint, error, children }) {
  return (
    <div className="form-field">
      <label htmlFor={id}>
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      {children}
      {hint && (
        <span className="form-hint" id={`${id}-hint`}>
          {hint}
        </span>
      )}
      {error && (
        <span className="field-error" id={`${id}-error`}>
          {error}
        </span>
      )}
    </div>
  );
}

function FoodForm({ item = null, categories, onSaved, onCancel }) {
  const isEdit = item !== null;
  const baseId = useId();
  const formRef = useRef(null);

  const [values, setValues] = useState(() => getInitialValues(item, categories));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [focusRequest, setFocusRequest] = useState(0);

  // After an error appears, move the cursor to the first field with a problem.
  useEffect(() => {
    if (focusRequest === 0) return;
    const firstInvalid = formRef.current?.querySelector('[aria-invalid="true"]');
    if (firstInvalid) firstInvalid.focus();
  }, [focusRequest]);

  // Keeps the item's old category in the list even if its rule was removed.
  const categoryOptions =
    values.category && !categories.includes(values.category)
      ? [...categories, values.category]
      : categories;

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    // Clear the error of a field as soon as the person edits it
    setErrors((current) => {
      const next = { ...current };
      delete next[name];
      return next;
    });
  }

  function fieldId(field) {
    return `${baseId}-${field}`;
  }

  /** The props every input shares: id, value, change handler and accessibility info. */
  function controlProps(field, { required = false, hint = false } = {}) {
    const describedBy = [
      hint ? `${fieldId(field)}-hint` : "",
      errors[field] ? `${fieldId(field)}-error` : "",
    ]
      .filter(Boolean)
      .join(" ");

    return {
      id: fieldId(field),
      name: field,
      value: values[field],
      onChange: handleChange,
      "aria-required": required ? "true" : undefined,
      "aria-invalid": errors[field] ? "true" : undefined,
      "aria-describedby": describedBy || undefined,
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    setFormError("");

    const clientErrors = validate(values);
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      setFormError("Please fix the problems marked below.");
      setFocusRequest((count) => count + 1);
      return;
    }

    const payload = {
      name: values.name.trim(),
      category: values.category,
      quantity: Number(values.quantity),
      unit: values.unit,
      expiry_date: values.expiry_date,
      storage: values.storage,
      package_status: values.package_status,
      stored_on: values.stored_on, // empty text means "not recorded"
    };

    setSaving(true);
    try {
      const data = isEdit
        ? await updateItem(item.id, payload)
        : await createItem(payload);
      onSaved(data.item);
    } catch (error) {
      const fieldErrors = {};
      for (const field of FIELDS) {
        if (error.errors && error.errors[field]) {
          fieldErrors[field] = error.errors[field];
        }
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

  return (
    <form
      className="food-form card"
      onSubmit={handleSubmit}
      noValidate
      ref={formRef}
    >
      <h2 className="form-title">{isEdit ? `Edit ${item.name}` : "Add food"}</h2>
      <p className="form-hint">Fields marked * are required.</p>

      <div className="form-grid">
        <Field id={fieldId("name")} label="Name" required error={errors.name}>
          <input
            type="text"
            maxLength={100}
            autoComplete="off"
            autoFocus
            {...controlProps("name", { required: true })}
          />
        </Field>

        <Field
          id={fieldId("category")}
          label="Category"
          required
          error={errors.category}
        >
          <select {...controlProps("category", { required: true })}>
            <option value="">Select a category</option>
            {categoryOptions.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </Field>

        <Field
          id={fieldId("quantity")}
          label="Quantity"
          required
          error={errors.quantity}
        >
          <input
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            {...controlProps("quantity", { required: true })}
          />
        </Field>

        <Field id={fieldId("unit")} label="Unit" required error={errors.unit}>
          <select {...controlProps("unit", { required: true })}>
            <option value="">Select a unit</option>
            {UNITS.map((unit) => (
              <option key={unit} value={unit}>
                {unit}
              </option>
            ))}
          </select>
        </Field>

        <Field
          id={fieldId("expiry_date")}
          label="Date on the pack"
          required
          error={errors.expiry_date}
        >
          <input
            type="date"
            {...controlProps("expiry_date", { required: true })}
          />
        </Field>

        <Field
          id={fieldId("storage")}
          label="Stored in"
          required
          error={errors.storage}
        >
          <select {...controlProps("storage", { required: true })}>
            <option value="">Select storage</option>
            {STORAGE_TYPES.map((storage) => (
              <option key={storage} value={storage}>
                {storage}
              </option>
            ))}
          </select>
        </Field>

        <Field
          id={fieldId("package_status")}
          label="Package"
          required
          error={errors.package_status}
        >
          <select {...controlProps("package_status", { required: true })}>
            <option value="">Opened or sealed?</option>
            {PACKAGE_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </Field>

        <Field
          id={fieldId("stored_on")}
          label="Date it went into the fridge"
          hint="Optional. Needed for the fridge storage check. Today or up to 30 days ago."
          error={errors.stored_on}
        >
          <input
            type="date"
            min={fridgeDateRange().min}
            max={fridgeDateRange().max}
            {...controlProps("stored_on", { hint: true })}
          />
        </Field>
      </div>

      {formError && (
        <p className="message message-error" role="alert">
          {formError}
        </p>
      )}

      <div className="form-actions">
        <button type="submit" className="button" disabled={saving}>
          {saving ? "Saving..." : isEdit ? "Save changes" : "Add item"}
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

export default FoodForm;