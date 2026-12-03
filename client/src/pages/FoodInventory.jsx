import { useEffect, useRef, useState } from "react";
import { getItems, getRules, deleteItem } from "../services/api";
import { formatDate } from "../utils/format";
import { buildDonationCsv, downloadCsv, getDonationItems } from "../utils/csv";
import FoodCard from "../components/FoodCard";
import FoodForm from "../components/FoodForm";
import EventForm from "../components/EventForm";
import FilterBar from "../components/FilterBar";
import "./FoodInventory.css";

const LOADING_STATE = { status: "loading", items: [], today: "", message: "" };

const EVENT_VERBS = { EATEN: "eaten", DONATED: "donated", WASTED: "wasted" };

/** Compares category names ignoring capital letters and extra spaces. */
function normalize(text) {
  return String(text || "").trim().toLowerCase();
}

/**
 * The categories for the filter: only the ones that have items.
 * The selected category always stays in the list, so the dropdown
 * never shows a choice that is different from what is filtered.
 */
function getCategoryOptions(items, selected) {
  const byKey = new Map();
  if (selected) byKey.set(normalize(selected), selected);
  for (const item of items) {
    const key = normalize(item.category);
    if (!byKey.has(key)) byKey.set(key, item.category);
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b));
}

function FoodInventory() {
  const [state, setState] = useState(LOADING_STATE);
  const [categories, setCategories] = useState([]);
  const [reloadKey, setReloadKey] = useState(0);
  // null = nothing open, otherwise { type: "add" | "edit" | "record" | "delete", item? }
  const [formMode, setFormMode] = useState(null);
  const [notice, setNotice] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const slotRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    Promise.all([getItems(), getRules()])
      .then(([itemData, ruleData]) => {
        if (cancelled) return;
        setCategories(ruleData.rules.map((rule) => rule.category));
        setState({
          status: "ready",
          items: itemData.items,
          today: itemData.today,
          message: "",
        });
      })
      .catch((error) => {
        if (cancelled) return;
        setState({
          status: "error",
          items: [],
          today: "",
          message: error.message,
        });
      });

    // If the page is closed before the answer arrives, ignore the answer.
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  // When a form or the delete question opens, scroll to it and move the cursor into it.
  useEffect(() => {
    if (!formMode || !slotRef.current) return;
    slotRef.current.scrollIntoView({ block: "start" });
    const target = slotRef.current.querySelector("[data-autofocus], input");
    if (target) target.focus({ preventScroll: true });
  }, [formMode]);

  function reloadList() {
    setReloadKey((key) => key + 1);
  }

  function retry() {
    setState(LOADING_STATE);
    setFormMode(null);
    reloadList();
  }

  function clearFilters() {
    setCategoryFilter("");
    setStatusFilter("");
  }

  function openForm(mode) {
    setNotice("");
    setActionError("");
    setFormMode(mode);
  }

  function closeForm() {
    setFormMode(null);
    setActionError("");
  }

  function handleSaved(savedItem) {
    const wasEdit = formMode && formMode.type === "edit";
    setFormMode(null);
    // Show everything again, so the saved item cannot be hidden by a filter.
    clearFilters();
    setNotice(`${savedItem.name} was ${wasEdit ? "updated" : "added"}.`);
    reloadList();
  }

  function handleRecorded({ event, item }) {
    const verb = EVENT_VERBS[event.event_type] || "recorded";
    const nothingLeft = Number(item.quantity) === 0;
    setFormMode(null);
    setNotice(
      `${event.quantity} ${event.unit} of ${event.food_name} recorded as ${verb}.` +
        (nothingLeft ? " Nothing is left, so it was removed from the list." : "")
    );
    reloadList();
  }

  async function confirmDelete() {
    if (deleting || !formMode || formMode.type !== "delete") return;
    const { item } = formMode;

    setDeleting(true);
    setActionError("");
    try {
      await deleteItem(item.id);
      setFormMode(null);
      setNotice(`${item.name} was deleted.`);
      // Remove the card straight away, then load the real list.
      setState((current) => ({
        ...current,
        items: current.items.filter((other) => other.id !== item.id),
      }));
    } catch (error) {
      setActionError(error.message);
    } finally {
      setDeleting(false);
      reloadList();
    }
  }

  function handleExport() {
    const donationItems = getDonationItems(state.items);
    if (donationItems.length === 0) return;

    const filename = `donation-list-${state.today}.csv`;
    downloadCsv(filename, buildDonationCsv(state.items, state.today));

    const noun = donationItems.length === 1 ? "item" : "items";
    setNotice(`${filename} was downloaded with ${donationItems.length} ${noun}.`);
  }

  const count = state.items.length;
  const donationCount = getDonationItems(state.items).length;
  const filtersActive = categoryFilter !== "" || statusFilter !== "";

  const visibleItems = state.items.filter((item) => {
    const categoryMatches =
      categoryFilter === "" ||
      normalize(item.category) === normalize(categoryFilter);
    const statusMatches =
      statusFilter === "" || item.ranking.urgency === statusFilter;
    return categoryMatches && statusMatches;
  });
  const visibleCount = visibleItems.length;

  let countText = "No items yet.";
  if (count > 0) {
    const noun = count === 1 ? "item" : "items";
    countText = filtersActive
      ? `Showing ${visibleCount} of ${count} ${noun}`
      : `${count} ${noun}`;
    countText += ` · ranked as of ${formatDate(state.today)}`;
  }

  return (
    <section>
      <h1>Inventory</h1>
      <p className="page-intro">
        Items are listed by the date on the pack, soonest first. The badge also
        takes storage rules into account.
      </p>

      {state.status === "loading" && (
        <p className="message" role="status">
          Loading your items...
        </p>
      )}

      {state.status === "error" && (
        <div className="message message-error" role="alert">
          <p>{state.message}</p>
          <button type="button" className="button" onClick={retry}>
            Try again
          </button>
        </div>
      )}

      {state.status === "ready" && (
        <>
          {notice && (
            <p className="message message-success" role="status">
              {notice}
            </p>
          )}

          {formMode && (
            <div className="form-slot" ref={slotRef}>
              {(formMode.type === "add" || formMode.type === "edit") && (
                <FoodForm
                  key={formMode.type === "edit" ? formMode.item.id : "new"}
                  item={formMode.type === "edit" ? formMode.item : null}
                  categories={categories}
                  onSaved={handleSaved}
                  onCancel={closeForm}
                />
              )}

              {formMode.type === "record" && (
                <EventForm
                  key={`record-${formMode.item.id}`}
                  item={formMode.item}
                  onSaved={handleRecorded}
                  onCancel={closeForm}
                />
              )}

              {formMode.type === "delete" && (
                <div className="message message-error" role="alert">
                  <p>
                    <strong>Delete {formMode.item.name}?</strong>
                  </p>
                  <p>
                    Use this for items added by mistake. If it was eaten,
                    donated or thrown away, choose Record use instead, so your
                    totals stay correct.
                  </p>
                  {actionError && <p>{actionError}</p>}
                  <div className="form-actions">
                    <button
                      type="button"
                      className="button button-danger"
                      onClick={confirmDelete}
                      disabled={deleting}
                    >
                      {deleting ? "Deleting..." : "Yes, delete"}
                    </button>
                    <button
                      type="button"
                      className="button button-secondary"
                      onClick={closeForm}
                      disabled={deleting}
                      data-autofocus
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="inventory-toolbar">
            <p className="item-count" role="status">
              {countText}
            </p>
            <div className="toolbar-actions">
              {count > 0 && (
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={handleExport}
                  disabled={donationCount === 0}
                >
                  Export donation list ({donationCount})
                </button>
              )}
              {!formMode && (
                <button
                  type="button"
                  className="button"
                  onClick={() => openForm({ type: "add" })}
                >
                  Add food
                </button>
              )}
            </div>
          </div>

          {count > 0 && (
            <p className="export-note">
              {donationCount === 0
                ? "No items are eligible for donation right now, so there is nothing to export."
                : "The donation list includes every item the app's rules mark as eligible, whatever filters are on. Check local law and the food bank's own requirements before donating."}
            </p>
          )}

          {count > 0 && (
            <FilterBar
              categories={getCategoryOptions(state.items, categoryFilter)}
              category={categoryFilter}
              status={statusFilter}
              onCategoryChange={setCategoryFilter}
              onStatusChange={setStatusFilter}
              onClear={clearFilters}
            />
          )}

          {count > 0 && visibleCount === 0 && (
            <div className="message">
              <p>No items match these filters.</p>
              <button type="button" className="button" onClick={clearFilters}>
                Clear filters
              </button>
            </div>
          )}

          {visibleCount > 0 && (
            <ul className="item-grid">
              {visibleItems.map((item) => (
                <li key={item.id}>
                  <FoodCard
                    item={item}
                    onRecord={(chosen) => openForm({ type: "record", item: chosen })}
                    onEdit={(chosen) => openForm({ type: "edit", item: chosen })}
                    onDelete={(chosen) => openForm({ type: "delete", item: chosen })}
                  />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

export default FoodInventory;