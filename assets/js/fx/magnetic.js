// Magnetic buttons: anything with class="magnetic" drifts toward the pointer
// while it's within the element's own bounding box, then springs back
// (the spring-back easing lives in CSS: see .magnetic in _animations.scss).
// Tune pull strength per-element with data-magnetic-strength="0.5".
(() => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  document.querySelectorAll(FX.MAGNETIC_SELECTOR).forEach((el) => {
    const strength = Number(el.dataset.magneticStrength || 0.35);

    el.addEventListener("mousemove", (e) => {
      const rect = el.getBoundingClientRect();
      const relX = e.clientX - rect.left - rect.width / 2;
      const relY = e.clientY - rect.top - rect.height / 2;
      el.style.transform = `translate(${relX * strength}px, ${relY * strength}px)`;
    });

    el.addEventListener("mouseleave", () => {
      el.style.transform = "translate(0, 0)";
    });
  });
})();
