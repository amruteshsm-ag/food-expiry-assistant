const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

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

  return data;
}

export function getHealth() {
  return request("/health");
}

export function getItems() {
  return request("/items");
}