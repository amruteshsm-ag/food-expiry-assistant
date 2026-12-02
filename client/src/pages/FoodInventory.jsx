import { useEffect, useRef, useState } from "react";
import { getItems, getRules, deleteItem } from "../services/api";
import { formatDate } from "../utils/format";
import FoodCard from "../components/FoodCard";
import FoodForm from "../components/FoodForm";
import EventForm from "../components/EventForm";
import "./FoodInventory.css";

const LOADING_STATE = { status: "loading", items: [], today: "", message: "" };

const EVENT_VERBS = { EATEN: "eaten", DONATED: "donated", WASTED: "wasted" };

function FoodInventory() {
  const [state, setState] = useState(LOADING_STATE);
  const [categories, setCategories] = useState([]);
  const [reloadKey, setReloadKey] = useState(0);
  // null = nothing open, otherwise { type: "add" | "edit" | "record" | "delete", item? }
  const [formMode, setFormMode] = useState(null);
  const [notice, setNotice] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState("");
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

  const count = state.items.length;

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
            <p className="item-count">
              {count === 0
                ? "No items yet."
                : `${count} ${count === 1 ? "item" : "items"} · ranked as of ${formatDate(state.today)}`}
            </p>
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

          {count > 0 && (
            <ul className="item-grid">
              {state.items.map((item) => (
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