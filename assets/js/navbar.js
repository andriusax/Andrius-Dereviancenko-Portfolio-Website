// Single toggle button morphs between hamburger/close and drives the
// full-screen nav overlay — see .nav-toggle / .nav-overlay in _navbar.scss.
(() => {
  const toggle = document.querySelector(".nav-toggle");
  const overlay = document.querySelector(".nav-overlay");
  if (!toggle || !overlay) return;

  const setOpen = (open) => {
    toggle.classList.toggle("is-active", open);
    overlay.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    document.body.style.overflow = open ? "hidden" : "";
  };

  toggle.addEventListener("click", () => {
    setOpen(!overlay.classList.contains("is-open"));
  });

  // Every link closes the overlay on click, WORK included — its submenu
  // now opens on hover/focus (pure CSS, see _navbar.scss), so clicking the
  // word itself just navigates to the /work/ fallback page like any other link.
  overlay.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setOpen(false));
  });

  // Submenu open/closed state is driven entirely by CSS :hover/:focus-within;
  // this only keeps aria-expanded in sync for screen readers.
  const workItem = overlay.querySelector(".nav-overlay__item--work");
  const workParent = workItem?.querySelector(".nav-overlay__parent");

  if (workItem && workParent) {
    const syncExpanded = () => {
      workParent.setAttribute("aria-expanded", String(workItem.matches(":hover, :focus-within")));
    };
    workItem.addEventListener("mouseenter", syncExpanded);
    workItem.addEventListener("mouseleave", syncExpanded);
    workItem.addEventListener("focusin", syncExpanded);
    workItem.addEventListener("focusout", syncExpanded);
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") setOpen(false);
  });
})();
