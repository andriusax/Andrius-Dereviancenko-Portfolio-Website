// 4-swatch background/accent theme switcher (see .color-switcher in
// _color-switcher.scss and the theme pairs in _variables.scss). Persists
// the choice in localStorage so it survives a reload. The picker itself
// lives hidden under the sun button (.theme-toggle) and slides out on click.
(() => {
  const root = document.documentElement;
  const themeSwitcher = document.querySelector(".theme-switcher");
  const themeToggle = document.querySelector(".theme-toggle");
  const swatches = document.querySelectorAll(".color-switcher__swatch");
  if (!swatches.length) return;

  const STORAGE_KEY = "site-theme";
  const DEFAULT_THEME = "yellow";

  const applyTheme = (theme) => {
    if (theme && theme !== DEFAULT_THEME) {
      root.setAttribute("data-theme", theme);
    } else {
      root.removeAttribute("data-theme");
    }
    swatches.forEach((s) => {
      s.classList.toggle("is-active", s.dataset.theme === (theme || DEFAULT_THEME));
    });
  };

  let saved = null;
  try {
    saved = localStorage.getItem(STORAGE_KEY);
  } catch (err) {
    // Storage unavailable (private mode, blocked cookies) — fall back to default.
  }
  applyTheme(saved || DEFAULT_THEME);

  swatches.forEach((swatch) => {
    swatch.addEventListener("click", () => {
      const theme = swatch.dataset.theme;
      applyTheme(theme);
      try {
        localStorage.setItem(STORAGE_KEY, theme);
      } catch (err) {
        // Ignore — theme still applies for this page view.
      }
    });
  });

  if (themeSwitcher && themeToggle) {
    const setOpen = (open) => {
      themeSwitcher.classList.toggle("is-open", open);
      themeToggle.classList.toggle("is-active", open);
      themeToggle.setAttribute("aria-expanded", String(open));
    };

    themeToggle.addEventListener("click", (e) => {
      e.stopPropagation();
      setOpen(!themeSwitcher.classList.contains("is-open"));
    });

    document.addEventListener("click", (e) => {
      if (!themeSwitcher.contains(e.target)) setOpen(false);
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") setOpen(false);
    });
  }
})();
