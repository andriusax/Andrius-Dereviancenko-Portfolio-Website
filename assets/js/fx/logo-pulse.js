// Idle-pulses the header logo's stretch letters ("A D" in navbar.html) on
// independent, randomized schedules, by toggling the same .is-pulsing
// class that :hover/:focus-within also target in _navbar.scss — so there
// is only ever one CSS transition driving the whole effect, never a
// parallel animation to hand off to/from. HOLD_MIN_MS/HOLD_MAX_MS match
// ambient-line.js's own cluster hold time on purpose, so the two effects
// share one rhythm instead of visibly running at different speeds.
(() => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const letters = document.querySelectorAll(".site-header__logo .stretch-letter__glyph");
  if (!letters.length) return;

  const HOLD_MIN_MS = 1600, HOLD_MAX_MS = 3200;
  const GAP_MIN_MS = 4000, GAP_MAX_MS = 8000;
  const rand = (min, max) => min + Math.random() * (max - min);

  letters.forEach((letter) => {
    const cycle = () => {
      setTimeout(() => {
        letter.classList.add("is-pulsing");
        setTimeout(() => {
          letter.classList.remove("is-pulsing");
          cycle();
        }, rand(HOLD_MIN_MS, HOLD_MAX_MS));
      }, rand(GAP_MIN_MS, GAP_MAX_MS));
    };
    cycle();
  });
})();
