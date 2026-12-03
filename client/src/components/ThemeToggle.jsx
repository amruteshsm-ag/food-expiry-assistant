import { useState } from "react";

const STORAGE_KEY = "theme";

// The script in index.html has already set the theme, so we just read it.
function readTheme() {
  const current = document.documentElement.getAttribute("data-theme");
  return current === "dark" ? "dark" : "light";
}

function ThemeToggle() {
  const [theme, setTheme] = useState(readTheme);
  const isDark = theme === "dark";

  function toggle() {
    const next = isDark ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage is blocked, so the choice lasts until the page is closed.
    }
    setTheme(next);
  }

  return (
    <button type="button" className="theme-toggle" onClick={toggle}>
      <span aria-hidden="true">{isDark ? "☀️" : "🌙"}</span>
      {isDark ? "Light mode" : "Dark mode"}
    </button>
  );
}

export default ThemeToggle;