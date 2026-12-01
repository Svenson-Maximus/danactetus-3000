(() => {
  const device = window.matchMedia("(prefers-color-scheme: dark)");
  let preference;
  try {
    const saved = localStorage.getItem("danactetus:theme");
    if (saved === "dark" || saved === "light") preference = saved;
  } catch {
    // Theme controls still work while the page is open.
  }

  function apply() {
    const dark = preference ? preference === "dark" : device.matches;
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document.querySelector('meta[name="theme-color"]').content = dark ? "#1b251e" : "#f6f0e2";
    const toggle = document.querySelector("#theme-toggle");
    if (toggle) {
      toggle.setAttribute("aria-pressed", String(dark));
      toggle.firstElementChild.textContent = dark ? "☀" : "☾";
    }
  }

  apply();
  device.addEventListener("change", apply);
  document.addEventListener("DOMContentLoaded", () => {
    apply();
    document.querySelector("#theme-toggle").onclick = () => {
      preference = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      try {
        localStorage.setItem("danactetus:theme", preference);
      } catch {
        // The current page can still reflect the selection.
      }
      apply();
    };
  });
})();
