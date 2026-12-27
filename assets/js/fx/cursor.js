// Custom cursor dot that eases toward the pointer, swells over links, and
// grows further on click/press for tactile feedback. Fine-pointer devices
// only (no point chasing a finger on a touchscreen).
(() => {
  const isFinePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!isFinePointer || prefersReduced) return;

  const dot = document.createElement("div");
  dot.className = "cursor-dot";
  dot.setAttribute("aria-hidden", "true");
  document.body.appendChild(dot);

  let x = window.innerWidth / 2;
  let y = window.innerHeight / 2;
  let targetX = x;
  let targetY = y;

  // Scale is eased in the same rAF loop as position (not a CSS transition)
  // because `transform` gets overwritten by this loop every frame anyway —
  // a CSS transition on the same property would just get clobbered.
  let scale = 1;
  let targetScale = 1;

  window.addEventListener("pointermove", (e) => {
    targetX = e.clientX;
    targetY = e.clientY;
  });

  document.addEventListener("pointerover", (e) => {
    const isInteractive = Boolean(e.target.closest(`a, button, ${FX.MAGNETIC_SELECTOR}`));
    dot.classList.toggle("is-hovering-link", isInteractive);
  });

  document.addEventListener("pointerdown", () => {
    targetScale = 1.7;
  });

  document.addEventListener("pointerup", () => {
    targetScale = 1;
  });

  const tick = () => {
    x += (targetX - x) * 0.2;
    y += (targetY - y) * 0.2;
    scale += (targetScale - scale) * 0.3;
    dot.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${scale})`;
    requestAnimationFrame(tick);
  };
  tick();
})();
