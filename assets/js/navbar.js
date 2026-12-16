// Single toggle button morphs between hamburger/close and drives the
// full-screen nav overlay — see .nav-toggle / .nav-overlay in _navbar.scss.
(() => {
  const toggle = document.querySelector(".nav-toggle");
  const overlay = document.querySelector(".nav-overlay");
  if (!toggle || !overlay) return;

  const workItem = overlay.querySelector(".nav-overlay__item--work");
  const disclosureBtn = workItem?.querySelector(".nav-overlay__disclosure");

  const setOpen = (open) => {
    toggle.classList.toggle("is-active", open);
    overlay.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    document.body.style.overflow = open ? "hidden" : "";
    // Always reopen collapsed, regardless of how it was left last time.
    if (!open && workItem) {
      workItem.classList.remove("is-open");
      disclosureBtn?.setAttribute("aria-expanded", "false");
    }
  };

  toggle.addEventListener("click", () => {
    setOpen(!overlay.classList.contains("is-open"));
  });

  // Every link closes the overlay on click, WORK included — clicking the
  // word itself navigates to the /work/ fallback page like any other link.
  overlay.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setOpen(false));
  });

  // The submenu opens on hover/focus for mouse and keyboard users (pure
  // CSS, see _navbar.scss). Touch devices have no hover state, so tapping
  // WORK's own link would just navigate away immediately — the separate
  // .nav-overlay__disclosure button exists so tapping it can toggle
  // .is-open instead, without ever triggering that navigation.
  if (workItem && disclosureBtn) {
    const syncExpanded = () => {
      const open = workItem.classList.contains("is-open") || workItem.matches(":hover, :focus-within");
      disclosureBtn.setAttribute("aria-expanded", String(open));
    };

    disclosureBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      workItem.classList.toggle("is-open");
      syncExpanded();
    });

    workItem.addEventListener("mouseenter", syncExpanded);
    workItem.addEventListener("mouseleave", syncExpanded);
    workItem.addEventListener("focusin", syncExpanded);
    workItem.addEventListener("focusout", syncExpanded);
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") setOpen(false);
  });
})();
