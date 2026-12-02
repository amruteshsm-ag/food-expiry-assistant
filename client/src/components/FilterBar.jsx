import { useId } from "react";
import "./FilterBar.css";
import { URGENCY_LABELS } from "../utils/format";

const STATUS_OPTIONS = ["USE_TODAY", "USE_SOON", "SAFE", "DISCARD"];

function FilterBar({
  categories,
  category,
  status,
  onCategoryChange,
  onStatusChange,
  onClear,
}) {
  const baseId = useId();
  const hasFilters = category !== "" || status !== "";

  return (
    <div className="filter-bar" role="group" aria-label="Filter the items">
      <div className="filter-field">
        <label htmlFor={`${baseId}-category`}>Category</label>
        <select
          id={`${baseId}-category`}
          value={category}
          onChange={(event) => onCategoryChange(event.target.value)}
        >
          <option value="">All categories</option>
          {categories.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor={`${baseId}-status`}>Status</label>
        <select
          id={`${baseId}-status`}
          value={status}
          onChange={(event) => onStatusChange(event.target.value)}
        >
          <option value="">All statuses</option>
          {STATUS_OPTIONS.map((value) => (
            <option key={value} value={value}>
              {URGENCY_LABELS[value]}
            </option>
          ))}
        </select>
      </div>

      <button
        type="button"
        className="button button-secondary"
        onClick={onClear}
        disabled={!hasFilters}
      >
        Clear filters
      </button>
    </div>
  );
}

export default FilterBar;