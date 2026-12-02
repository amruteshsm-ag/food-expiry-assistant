const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// Announced to the whole page after something is saved, edited or deleted,
// so parts like the alert banner can load their numbers again.
export const DATA_CHANGED_EVENT = "food-data-changed";

/**
 * Sends a request to the backend and returns the JSON answer.
 * Throws an Error with a readable message when something goes wrong.
 */
async function request(path, options) {
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, options);
  } catch {
    throw new Error("Could not reach the server. Check that it is running.");
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // The answer was not JSON. We handle that below.
  }

  if (!response.ok) {
    const error = new Error(
      (data && data.message) || "The server returned an error."
    );
    error.errors = data && data.errors;
    throw error;
  }

  // Anything other than a plain read changes data, so tell the page.
  if (options && options.method && options.method !== "GET") {
    window.dispatchEvent(new Event(DATA_CHANGED_EVENT));
  }

  return data;
}

/** Builds the options for a request that sends JSON. */
function jsonOptions(method, body) {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

export function getHealth() {
  return request("/health");
}

export function getItems() {
  return request("/items");
}

export function getRules() {
  return request("/rules");
}

export function getDashboard(days) {
  const query = days ? `?days=${encodeURIComponent(days)}` : "";
  return request(`/dashboard${query}`);
}

export function createItem(item) {
  return request("/items", jsonOptions("POST", item));
}

export function updateItem(id, item) {
  return request(`/items/${encodeURIComponent(id)}`, jsonOptions("PUT", item));
}

export function deleteItem(id) {
  return request(`/items/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export function recordEvent(id, event) {
  return request(
    `/items/${encodeURIComponent(id)}/events`,
    jsonOptions("POST", event)
  );
}

export function updateRules(rules) {
  return request("/rules", jsonOptions("PUT", { rules }));
}