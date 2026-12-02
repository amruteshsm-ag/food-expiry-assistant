import { useEffect, useState } from "react";
import { getItems, getRules } from "../services/api";
import { formatDate } from "../utils/format";
import FoodCard from "../components/FoodCard";
import FoodForm from "../components/FoodForm";
import "./FoodInventory.css";

const LOADING_STATE = { status: "loading", items: [], today: "", message: "" };

function FoodInventory() {
  const [state, setState] = useState(LOADING_STATE);
  const [categories, setCategories] = useState([]);
  const [reloadKey, setReloadKey] = useState(0);
  // null = no form, { type: "add" } or { type: "edit", item }
  const [formMode, setFormMode] = useState(null);
  const [notice, setNotice] = useState("");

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

  function retry() {
    setState(LOADING_STATE);
    setFormMode(null);
    setReloadKey((key) => key + 1);
  }

  function openAddForm() {
    setNotice("");
    setFormMode({ type: "add" });
  }

  function openEditForm(item) {
    setNotice("");
    setFormMode({ type: "edit", item });
  }

  function closeForm() {
    setFormMode(null);
  }

  function handleSaved(savedItem) {
    const wasEdit = formMode && formMode.type === "edit";
    setFormMode(null);
    setNotice(`${savedItem.name} was ${wasEdit ? "updated" : "added"}.`);
    // Load the list again. The old list stays visible until the new one arrives.
    setReloadKey((key) => key + 1);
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
            <FoodForm
              key={formMode.type === "edit" ? formMode.item.id : "new"}
              item={formMode.type === "edit" ? formMode.item : null}
              categories={categories}
              onSaved={handleSaved}
              onCancel={closeForm}
            />
          )}

          <div className="inventory-toolbar">
            <p className="item-count">
              {count === 0
                ? "No items yet."
                : `${count} ${count === 1 ? "item" : "items"} · ranked as of ${formatDate(state.today)}`}
            </p>
            {!formMode && (
              <button type="button" className="button" onClick={openAddForm}>
                Add food
              </button>
            )}
          </div>

          {count > 0 && (
            <ul className="item-grid">
              {state.items.map((item) => (
                <li key={item.id}>
                  <FoodCard item={item} onEdit={openEditForm} />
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