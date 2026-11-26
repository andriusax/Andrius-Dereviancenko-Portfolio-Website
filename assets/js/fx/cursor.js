// Custom cursor dot that eases toward the pointer and swells over links.
// Fine-pointer devices only (no point chasing a finger on a touchscreen).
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

  window.addEventListener("pointermove", (e) => {
    targetX = e.clientX;
    targetY = e.clientY;
  });

  document.addEventListener("pointerover", (e) => {
    const isInteractive = Boolean(e.target.closest("a, button, .magnetic"));
    dot.classList.toggle("is-hovering-link", isInteractive);
  });

  const tick = () => {
    x += (targetX - x) * 0.2;
    y += (targetY - y) * 0.2;
    dot.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    requestAnimationFrame(tick);
  };
  tick();
})();
