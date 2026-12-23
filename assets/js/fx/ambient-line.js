// Two pointer-driven behaviors layered on the ambient-line paths:
// 1. Proximity speed-up — unchanged from before, see the playbackRate block.
// 2. Click-to-follow — click directly on a line and it chases the cursor
//    (anchored at whichever point you clicked); click it again to drop it
//    wherever it currently is. Toggled per path, independently.
(() => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const PROXIMITY_RADIUS = 200; // px; beyond this a line sits at its normal 1x rate
  const MAX_RATE = 6;
  const CLICK_RADIUS = 20; // px; how close a click must land on a line to grab it
  const SAMPLES = 20; // points sampled along each path to approximate distance-to-curve
  const RATE_EASE = 0.08;
  // checkVisibility()'s default options check only display:none/content-visibility —
  // visibility:hidden and opacity:0 (how the closed nav overlay actually hides its
  // copy) are opt-in and must be requested explicitly, or every path reports visible.
  const VISIBILITY_OPTS = { opacityProperty: true, visibilityProperty: true };

  let mouseX = null;
  let mouseY = null;
  window.addEventListener("pointermove", (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
  });

  // Finds the sampled point along `path` (local, pre-transform coordinates)
  // closest to screen point (x, y), using `ctm` to map local -> screen.
  const nearest = (path, ctm, x, y) => {
    const total = path.getTotalLength();
    let best = Infinity;
    let bestLocal = null;
    for (let i = 0; i <= SAMPLES; i++) {
      const local = path.getPointAtLength((i / SAMPLES) * total);
      const screen = local.matrixTransform(ctm);
      const dx = screen.x - x;
      const dy = screen.y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < best) {
        best = d2;
        bestLocal = local;
      }
    }
    return { distance: Math.sqrt(best), local: bestLocal };
  };

  // Fixed for the page's lifetime — this is a static Jekyll page, nothing
  // inserts or removes .ambient-line instances after load (the nav overlay's
  // copy is already in the DOM from the start, just hidden until opened).
  const lines = Array.from(document.querySelectorAll(".ambient-line__path"), (path) => ({
    path,
    svg: path.ownerSVGElement,
    anim: null,
    rate: 1,
    following: false,
    anchorLocal: null, // point on the curve (pre-transform space) pinned to the cursor while following
    offset: { x: 0, y: 0 }, // current applied translate, in the same pre-transform space
  }));

  window.addEventListener("pointerdown", (e) => {
    for (const line of lines) {
      // Skip the currently-hidden copy (e.g. the nav overlay's lines while
      // the menu is closed) — it occupies the exact same screen position as
      // the visible one on its host page, so without this a click would
      // silently toggle the invisible twin instead of the line you can see.
      if (!line.path.checkVisibility(VISIBILITY_OPTS)) continue;
      // getScreenCTM() on the path itself (not its <svg>) already folds in
      // any transform this same click handler applied earlier, so hit-testing
      // stays correct however many times a line has already been dragged.
      const ctm = line.path.getScreenCTM();
      if (!ctm) continue;
      const hit = nearest(line.path, ctm, e.clientX, e.clientY);
      if (hit.distance <= CLICK_RADIUS) {
        if (line.following) {
          line.following = false; // drop it wherever it currently is
        } else {
          line.following = true;
          line.anchorLocal = hit.local;
        }
        break; // one line per click
      }
    }
  });

  const tick = () => {
    if (mouseX !== null) {
      lines.forEach((line) => {
        if (!line.path.checkVisibility(VISIBILITY_OPTS)) return;

        if (!line.anim) {
          const [a] = line.path.getAnimations();
          if (a) line.anim = a;
        }

        const liveCtm = line.path.getScreenCTM(); // current on-screen position, including any drag offset

        let targetRate = 1;
        if (liveCtm) {
          const { distance } = nearest(line.path, liveCtm, mouseX, mouseY);
          const proximity = Math.max(0, 1 - distance / PROXIMITY_RADIUS);
          targetRate = 1 + proximity * proximity * (MAX_RATE - 1); // squared falloff: only dramatic once genuinely close
        }
        line.rate += (targetRate - line.rate) * RATE_EASE;
        if (line.anim) line.anim.playbackRate = line.rate;

        if (line.following) {
          // Base CTM (the <svg>'s own, never including a path's individual
          // transform) is what anchorLocal was measured against, so it's
          // what converts the cursor's screen position back to that same
          // untransformed space. Set directly, no easing — pinned rigidly
          // to the cursor like a pencil tip, not chasing it with lag.
          const baseCtm = line.svg.getScreenCTM();
          if (baseCtm) {
            line.offset.x = (mouseX - baseCtm.e) / baseCtm.a - line.anchorLocal.x;
            line.offset.y = (mouseY - baseCtm.f) / baseCtm.d - line.anchorLocal.y;
            line.path.setAttribute("transform", `translate(${line.offset.x} ${line.offset.y})`);
          }
        }
      });
    }
    requestAnimationFrame(tick);
  };
  tick();
})();
