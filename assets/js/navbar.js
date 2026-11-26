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

  overlay.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setOpen(false));
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") setOpen(false);
  });
})();
