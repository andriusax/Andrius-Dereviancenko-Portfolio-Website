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

  // Every real link closes the overlay on click — except the WORK parent
  // link, which toggles its submenu open instead of navigating straight to
  // the fallback /work/ chooser page.
  overlay.querySelectorAll("a:not(.nav-overlay__parent)").forEach((link) => {
    link.addEventListener("click", () => setOpen(false));
  });

  const workParent = overlay.querySelector(".nav-overlay__parent");
  const workItem = workParent?.closest(".nav-overlay__item--work");

  if (workParent && workItem) {
    workParent.addEventListener("click", (e) => {
      e.preventDefault();
      const expanded = workItem.classList.toggle("is-expanded");
      workParent.setAttribute("aria-expanded", String(expanded));
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") setOpen(false);
  });
})();
