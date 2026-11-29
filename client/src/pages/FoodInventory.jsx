import { useEffect, useState } from "react";
import { getItems } from "../services/api";
import { formatDate } from "../utils/format";
import FoodCard from "../components/FoodCard";
import "./FoodInventory.css";

const LOADING_STATE = { status: "loading", items: [], today: "", message: "" };

function FoodInventory() {
  const [state, setState] = useState(LOADING_STATE);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    getItems()
      .then((data) => {
        if (cancelled) return;
        setState({
          status: "ready",
          items: data.items,
          today: data.today,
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

      {state.status === "ready" && count === 0 && (
        <p className="message">
          No items yet. The form for adding food comes in the next step.
        </p>
      )}

      {state.status === "ready" && count > 0 && (
        <>
          <p className="item-count">
            {count} {count === 1 ? "item" : "items"} · ranked as of{" "}
            {formatDate(state.today)}
          </p>
          <ul className="item-grid">
            {state.items.map((item) => (
              <li key={item.id}>
                <FoodCard item={item} />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

export default FoodInventory;