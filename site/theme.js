/* Runs in <head> so the page never flashes the wrong theme. */
(() => {
  let t = null;
  try { t = localStorage.getItem("rps-theme"); } catch { /* storage unavailable */ }
  document.documentElement.dataset.theme =
    t || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
})();
