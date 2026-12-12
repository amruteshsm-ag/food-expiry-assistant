import "./FoodCard.css";
import {
  formatDate,
  daysLeftText,
  formatMoney,
  stockValue,
  storageLabel,
  URGENCY_LABELS,
  ACTION_LABELS,
} from "../utils/format";
import { getFoodIcon } from "../utils/foodIcon";

function FoodCard({ item, onEdit, onRecord, onDelete }) {
  const { ranking } = item;
  const urgencyClass = ranking.urgency.toLowerCase().replace(/_/g, "-");

  // A "Remove" action would only repeat the urgency badge, so it is not shown twice.
  const showAction = ranking.action && ranking.action !== "DISCARD";
  const hasButtons = onRecord || onEdit || onDelete;

  const costValue = stockValue(item.quantity, item.unit_cost);
  const sellingValue = stockValue(item.quantity, item.selling_price);
  const isLoss = ranking.urgency === "DISCARD";
  const isAtRisk = ranking.urgency !== "SAFE" && costValue !== null;

  const batchParts = [];
  if (item.batch_no) batchParts.push(`Batch ${item.batch_no}`);
  if (item.barcode) batchParts.push(`Barcode ${item.barcode}`);

  return (
    <article className={`food-card food-card-${urgencyClass}`}>
      <div className="food-card-header">
        <div className="food-card-heading">
          <span className="food-card-icon" aria-hidden="true">
            {getFoodIcon(item)}
          </span>
          <h2 className="food-card-title">{item.name}</h2>
        </div>
        <span className={`badge badge-${urgencyClass}`}>
          {URGENCY_LABELS[ranking.urgency]}
        </span>
      </div>

      <p className="food-card-meta">
        {item.category} · {item.quantity} {item.unit}
      </p>

      {batchParts.length > 0 && (
        <p className="food-card-batch">{batchParts.join(" · ")}</p>
      )}

      <p>
        <strong>{daysLeftText(ranking.daysLeft)}</strong>{" "}
        <span className="food-card-meta">
          (expiry date: {formatDate(item.expiry_date)})
        </span>
      </p>

      {(costValue !== null || sellingValue !== null) && (
        <p className="food-card-money">
          {costValue !== null && <>Cost value {formatMoney(costValue)}</>}
          {costValue !== null && sellingValue !== null && " · "}
          {sellingValue !== null && <>Selling value {formatMoney(sellingValue)}</>}
        </p>
      )}

      {isAtRisk && (
        <p className={`food-card-risk ${isLoss ? "food-card-risk-loss" : ""}`}>
          {isLoss ? "Loss if removed" : "At risk if unsold"}: {formatMoney(costValue)}
        </p>
      )}

      <p className="food-card-reason">{ranking.reason}</p>

      {ranking.safetyStatus === "WITHIN_LIMIT" && (
        <p className="food-card-reason">{ranking.safetyReason}</p>
      )}

      {showAction && (
        <p>
          Suggested:{" "}
          <span className="badge badge-action">
            {ACTION_LABELS[ranking.action]}
          </span>
        </p>
      )}

      <ul className="food-card-tags">
        <li>{storageLabel(item.storage)}</li>
        <li>{item.package_status}</li>
        {ranking.eligibleForDonation && <li>Can be donated</li>}
      </ul>

      {ranking.warnings.length > 0 && (
        <ul className="food-card-warnings">
          {ranking.warnings.map((warning, index) => (
            <li key={index}>
              <span aria-hidden="true">⚠ </span>
              {warning}
            </li>
          ))}
        </ul>
      )}

      {ranking.notes.length > 0 && (
        <div className="food-card-notes">
          {ranking.notes.map((note, index) => (
            <p key={index}>{note}</p>
          ))}
        </div>
      )}

      {hasButtons && (
        <div className="food-card-actions">
          {onRecord && (
            <button
              type="button"
              className="button button-secondary button-small"
              onClick={() => onRecord(item)}
              aria-label={`Record use of ${item.name}`}
            >
              Record use
            </button>
          )}
          {onEdit && (
            <button
              type="button"
              className="button button-secondary button-small"
              onClick={() => onEdit(item)}
              aria-label={`Edit ${item.name}`}
            >
              Edit
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              className="button button-danger button-small"
              onClick={() => onDelete(item)}
              aria-label={`Delete ${item.name}`}
            >
              Delete
            </button>
          )}
        </div>
      )}
    </article>
  );
}

export default FoodCard;