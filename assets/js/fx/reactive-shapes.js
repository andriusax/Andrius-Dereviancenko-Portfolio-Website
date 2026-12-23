// Trailing circles that chase the pointer in a comet tail, plus a burst
// ring on click. Same DOM-injection approach as cursor.js (elements are
// created here, not by Liquid), and the same fine-pointer-only gate. Only
// runs on pages that opt in with a ".reactive-shapes-host" element, so one
// file can be loaded sitewide (see default.html) without lighting up
// everywhere.
(() => {
  const isFinePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!isFinePointer || prefersReduced) return;
  if (!document.querySelector(".reactive-shapes-host")) return;

  const DOT_COUNT = 7;

  const container = document.createElement("div");
  container.className = "reactive-shapes";
  container.setAttribute("aria-hidden", "true");
  document.body.appendChild(container);

  // Each dot eases toward the dot ahead of it (dot 0 toward the pointer
  // itself) instead of toward a shared history buffer — chasing a target
  // that's itself lagging is what produces the spread-out comet shape.
  // Easing eases off slightly further down the chain to exaggerate that spread.
  const dots = Array.from({ length: DOT_COUNT }, (_, i) => {
    const el = document.createElement("span");
    el.className = "reactive-shapes__dot";
    const t = i / (DOT_COUNT - 1);
    const size = 24 - t * 16;
    el.style.width = `${size}px`;
    el.style.height = `${size}px`;
    el.style.opacity = String(0.9 - t * 0.6);
    container.appendChild(el);
    return { el, x: 0, y: 0, ease: 0.32 - t * 0.14 };
  });

  let targetX = window.innerWidth / 2;
  let targetY = window.innerHeight / 2;

  window.addEventListener("pointermove", (e) => {
    targetX = e.clientX;
    targetY = e.clientY;
    if (!container.classList.contains("is-visible")) {
      dots.forEach((d) => {
        d.x = targetX;
        d.y = targetY;
      });
      container.classList.add("is-visible");
    }
  });

  window.addEventListener("pointerdown", (e) => {
    const ripple = document.createElement("span");
    ripple.className = "reactive-shapes__ripple";
    ripple.style.left = `${e.clientX}px`;
    ripple.style.top = `${e.clientY}px`;
    ripple.addEventListener("animationend", () => ripple.remove());
    container.appendChild(ripple);
  });

  const tick = () => {
    dots.forEach((d, i) => {
      const lead = i === 0 ? { x: targetX, y: targetY } : dots[i - 1];
      d.x += (lead.x - d.x) * d.ease;
      d.y += (lead.y - d.y) * d.ease;
      d.el.style.transform = `translate(${d.x}px, ${d.y}px) translate(-50%, -50%)`;
    });
    requestAnimationFrame(tick);
  };
  tick();
})();
