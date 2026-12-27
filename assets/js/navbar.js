// Single toggle button morphs between hamburger/close and drives the
// full-screen nav overlay — see .nav-toggle / .nav-overlay in _navbar.scss.
(() => {
  const toggle = document.querySelector(".nav-toggle");
  const overlay = document.querySelector(".nav-overlay");
  if (!toggle || !overlay) return;

  const workItem = overlay.querySelector(".nav-overlay__item--work");
  const workLink = workItem?.querySelector(".nav-overlay__link");
  const disclosureBtn = workItem?.querySelector(".nav-overlay__disclosure");
  // FX.MOBILE_BREAKPOINT (fx-constants.js) still has a separate, by-hand
  // copy in $breakpoint-mobile in _sass/_variables.scss — no build step
  // shares a constant between Sass and JS, so that one stays manual.
  const isMobileWidth = () => window.matchMedia(`(max-width: ${FX.MOBILE_BREAKPOINT}px)`).matches;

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

  // Every link closes the overlay on click — except WORK's own link, which
  // gets its own handler below, since on mobile it doesn't navigate at all.
  overlay.querySelectorAll("a").forEach((link) => {
    if (link === workLink) return;
    link.addEventListener("click", () => setOpen(false));
  });

  // The submenu reveal itself is pure CSS (:hover/:focus-within and
  // .is-open in _navbar.scss) — this block only handles what toggles
  // .is-open and keeps aria-expanded in sync.
  if (workItem && workLink && disclosureBtn) {
    const syncExpanded = () => {
      const open = workItem.classList.contains("is-open") || workItem.matches(":hover, :focus-within");
      disclosureBtn.setAttribute("aria-expanded", String(open));
    };

    disclosureBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      workItem.classList.toggle("is-open");
      syncExpanded();
    });

    // On mobile, WORK's own link becomes the (much bigger) tap target that
    // reveals the submenu instead of navigating to /work/ — the separate
    // disclosure chevron is too small to be the only way in on a touch
    // device. On desktop, hovering already reveals the submenu, so a click
    // here just behaves like a normal nav link and navigates.
    workLink.addEventListener("click", (e) => {
      if (!isMobileWidth()) {
        setOpen(false);
        return;
      }
      e.preventDefault();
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
