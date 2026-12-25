// Ambient line, v3: manga/anime speed-line bursts. Replaces v2's
// continuously-traveling curves entirely — real speed-lines don't crawl
// across a panel, they appear in one frozen instant, so this leans into a
// snap/hold/vanish rhythm instead of smooth continuous motion.
//
// Each ".ambient-line" container (one each on Home/Contact/Work-chooser's
// own content, plus one inside the nav overlay, plus one on About that's
// desktop-only via CSS — see _about.scss) runs its own independent field
// with its own randomized prevailing angle. A field is a scattered
// population of "clusters" — 3-6 parallel straight lines on desktop (2-4 on
// mobile) sharing one leading edge and one orientation, each a different
// length, a couple fraying into thinner offshoots near the tail like ink
// running out unevenly. Clusters snap in, hold briefly, and vanish on their
// own independent timers; a field just keeps the active count near a
// periodically re-rolled target for as long as the page is open.
//
// No continuous per-frame animation runs at all: every transition is a
// plain CSS opacity/filter flick (snap-in just fades in; vanish fades out
// *and* blurs, so a cluster reads as dissolving rather than popping off),
// so there's no rAF loop, no Animation/playbackRate bookkeeping, and nothing
// to keep in sync across phase-offset copies — all of that existed in v2
// specifically to fake a tail on a continuously moving dash, which a static
// held burst never needs. The only runtime work is a population-maintenance
// timer per field and one pointerdown listener.
(() => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const SVG_NS = "http://www.w3.org/2000/svg";
  const MOBILE_BREAKPOINT = 767; // matches $breakpoint-mobile in _variables.scss

  // Population: how many clusters are alive at once, and how often that
  // target is re-rolled so the population visibly drifts over time instead
  // of pinning at a constant count.
  const MIN_CLUSTERS = 2;
  const MAX_CLUSTERS_DESKTOP = 10;
  const MAX_CLUSTERS_MOBILE = 5;
  const LINES_MIN_DESKTOP = 3, LINES_MAX_DESKTOP = 6;
  const LINES_MIN_MOBILE = 2, LINES_MAX_MOBILE = 4;
  const MAINTAIN_INTERVAL_MS = 200; // how often a field tops itself up toward its target
  const TARGET_REROLL_MIN_MS = 3000, TARGET_REROLL_MAX_MS = 6000;

  // Snap/hold/vanish timing. Slowed down twice now per feedback — hold
  // lingers noticeably longer each time, and vanish keeps getting more room
  // to read as an actual blur-dissolve rather than a flick; snap-in alone
  // stays quick throughout, since the instant-arrival read is the point of
  // a speed-line and nothing said so far has been about the appearance.
  // Durations are set inline per-phase by this file, not fixed in the SCSS
  // (see spawnCluster below) — keep VANISH_MS and VANISH_BLUR_PX here as
  // the source of truth if retuning.
  const SNAP_MS = 100;
  const HOLD_MIN_MS = 1600, HOLD_MAX_MS = 3200;
  const VANISH_MS = 600;
  const VANISH_BLUR_PX = 6;

  // Cluster geometry, in the 0-1000 viewBox space shared by every container.
  const ANCHOR_MARGIN = 120; // keep cluster anchors off the hard edges
  const PERP_SPACING_MIN = 14, PERP_SPACING_MAX = 30; // gap between parallel lines in a cluster
  const PERP_JITTER = 6;
  const AXIS_JITTER = 10; // slight stagger of the "shared" leading edge, not perfectly flush
  const LINE_LENGTH_MIN = 140, LINE_LENGTH_MAX = 560;
  const ANGLE_JITTER_DEG = 15; // per-cluster jitter around the field's one prevailing angle

  // The bold-near/thin-far taper: a short thick segment at the leading edge,
  // then a longer thin one trailing behind it (opposite the travel
  // direction), rather than a smooth gradient between the two.
  const THICK_FRACTION = 0.2;
  const THICK_FRACTION_CAP = 60;
  const THICK_WIDTH_MIN = 3, THICK_WIDTH_MAX = 5;
  const THIN_WIDTH_MIN = 1.4, THIN_WIDTH_MAX = 2.4;

  // Roughly half the lines in a cluster fray into a couple of thinner
  // offshoots near the tail, approximating ink running out unevenly instead
  // of every line ending on a clean, identical taper.
  const FRAY_CHANCE = 0.5;
  const FRAY_COUNT = 2;
  const FRAY_START_FRACTION = 0.72; // how far along the thin segment the fray begins
  const FRAY_BASE_SPLIT_DEG = 4; // the two offshoots diverge from each other, not just from the main line
  const FRAY_ANGLE_JITTER_DEG = 12;
  const FRAY_LENGTH_MIN = 30, FRAY_LENGTH_MAX = 110;

  // Opacity: bolder than the old continuously-visible version (0.2-0.4),
  // since each burst is only ever on screen briefly rather than sitting
  // there permanently.
  const OPACITY_MIN = 0.35, OPACITY_MAX = 0.6;
  const THIN_OPACITY_FACTOR = 0.7;
  const FRAY_OPACITY_FACTOR = 0.6;

  // Keeping new clusters from spawning on top of existing ones — directly
  // defends against the original complaint that started this whole effect
  // ("they look like one line") — and keeping a new cluster's own anchor
  // off a section's actual text. Both are cheap, anchor-only point checks,
  // so a failed anchor just gets re-rolled (see spawnCluster) without ever
  // building that attempt's full geometry. A line's own *reach* into the
  // text from an anchor that was never on top of it is handled separately,
  // by truncating (see truncateStroke below) rather than retrying — a
  // 140-560 unit line, trailing in whatever single direction the field's
  // one random angle happens to point, can reach well over half the page
  // from an anchor nowhere near the text, so rejecting the whole cluster
  // for that would silently forbid most of one side of the page instead of
  // just the text itself.
  const ANCHOR_RETRIES = 8;
  const MIN_SEPARATION_PX = 110;
  const CONTENT_PADDING_PX = 56; // screen-space buffer kept clear around real text/links

  // checkVisibility()'s default options check only display:none/
  // content-visibility — visibility:hidden and opacity:0 (how the closed
  // nav overlay hides its copy) are opt-in per-check flags, not checked by
  // default.
  const VISIBILITY_OPTS = { opacityProperty: true, visibilityProperty: true };

  const rand = (min, max) => min + Math.random() * (max - min);
  const randInt = (min, max) => Math.round(rand(min, max));
  const degToRad = (deg) => (deg * Math.PI) / 180;

  // preserveAspectRatio="none" scales the 1000x1000 viewBox's x and y axes
  // independently to fill whatever aspect ratio the container actually has,
  // which would otherwise skew any angle computed in viewBox space (a 45°
  // line would render shallower on a wide section, steeper on a tall one).
  // That's fine for the old wandering curves, but speed-lines specifically
  // promise a coherent, deliberate shared direction, so it's worth
  // correcting for here: pre-skew the direction vector by the inverse of
  // the container's own x/y scale, so it un-skews back to the intended
  // on-screen angle once the SVG applies its real scaling.
  const screenAngleToViewBoxDir = (angleRad, scaleX, scaleY) => {
    const x = Math.cos(angleRad) / scaleX;
    const y = Math.sin(angleRad) / scaleY;
    const len = Math.hypot(x, y) || 1;
    return { x: x / len, y: y / len };
  };

  const randomAnchor = () => ({
    x: rand(ANCHOR_MARGIN, 1000 - ANCHOR_MARGIN),
    y: rand(ANCHOR_MARGIN, 1000 - ANCHOR_MARGIN),
  });

  const anchorTooClose = (field, candidateScreen, ctm) => {
    return field.clusters.some((cluster) => {
      const otherScreen = new DOMPoint(cluster.anchor.x, cluster.anchor.y).matrixTransform(ctm);
      const dx = otherScreen.x - candidateScreen.x, dy = otherScreen.y - candidateScreen.y;
      return Math.sqrt(dx * dx + dy * dy) < MIN_SEPARATION_PX;
    });
  };

  // The union of every sibling of the field's own <svg> within its host
  // container (".hero"/".contact"/".work-chooser"/".nav-overlay") — in every
  // one of those, the svg is the first child and everything after it is the
  // section's real heading/paragraph/links, so this generically captures
  // "the text" without needing to special-case each page's layout. Padded
  // outward a bit so lines don't just barely graze the text's edge either.
  const getContentRect = (field) => {
    const host = field.svg.parentElement;
    if (!host) return null;
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const child of host.children) {
      if (child === field.svg) continue;
      const r = child.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      left = Math.min(left, r.left);
      top = Math.min(top, r.top);
      right = Math.max(right, r.right);
      bottom = Math.max(bottom, r.bottom);
    }
    if (left === Infinity) return null;
    return {
      left: left - CONTENT_PADDING_PX,
      top: top - CONTENT_PADDING_PX,
      right: right + CONTENT_PADDING_PX,
      bottom: bottom + CONTENT_PADDING_PX,
    };
  };

  const pointInRect = (x, y, rect) =>
    !!rect && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;

  // Liang-Barsky line-clipping: how much of the segment (x1,y1)-(x2,y2),
  // parameterized as a 0-1 range running from its first point to its
  // second, falls inside the axis-aligned rect. Returns that { tMin, tMax }
  // sub-range, or null if the segment never enters the rect at all.
  const clipParams = (x1, y1, x2, y2, rect) => {
    const dx = x2 - x1, dy = y2 - y1;
    let tMin = 0, tMax = 1;
    const clip = (p, q) => {
      if (p === 0) return q >= 0;
      const t = q / p;
      if (p < 0) { if (t > tMax) return false; if (t > tMin) tMin = t; }
      else { if (t < tMin) return false; if (t < tMax) tMax = t; }
      return true;
    };
    const hits =
      clip(-dx, x1 - rect.left) &&
      clip(dx, rect.right - x1) &&
      clip(-dy, y1 - rect.top) &&
      clip(dy, rect.bottom - y1) &&
      tMin <= tMax;
    return hits ? { tMin, tMax } : null;
  };

  // Shortens one stroke so it stops right before it would reach the content
  // rect, instead of the whole cluster being thrown out for it. A stroke is
  // always a plain viewBox-space "M x1 y1 L x2 y2" (see buildCluster below);
  // its clip t-range is found in screen space (where the rect lives) via
  // the same Liang-Barsky clip as above, then applied straight back onto
  // the original viewBox-space endpoints — t is preserved across the screen
  // transform since any affine map keeps ratios along a line, so no inverse
  // transform is needed. A stroke that starts inside the rect (t=0 already
  // in-bounds) is dropped outright rather than left as a stub.
  const truncateStroke = (stroke, ctm, rect) => {
    if (!rect || !ctm) return stroke;
    const [x1, y1, x2, y2] = stroke.d.match(/-?[\d.]+/g).map(Number);
    const p1 = new DOMPoint(x1, y1).matrixTransform(ctm);
    const p2 = new DOMPoint(x2, y2).matrixTransform(ctm);
    const clip = clipParams(p1.x, p1.y, p2.x, p2.y, rect);
    if (!clip) return stroke; // never comes near the rect — unchanged
    if (clip.tMin <= 0) return null; // starts inside (or right on) the rect
    const t = clip.tMin;
    return { ...stroke, d: `M ${x1} ${y1} L ${x1 + (x2 - x1) * t} ${y1 + (y2 - y1) * t}` };
  };

  // Builds one cluster's stroke geometry: an array of { d, width,
  // opacityFactor } describing every <path> the cluster needs. scaleX/
  // scaleY come from the caller (shared across every retry attempt for one
  // spawn, since the container's layout can't change between them).
  const buildCluster = (field, anchor, scaleX, scaleY) => {
    const toDir = (angleRad) => screenAngleToViewBoxDir(angleRad, scaleX, scaleY);

    const angle = degToRad(field.angleDeg + rand(-ANGLE_JITTER_DEG, ANGLE_JITTER_DEG));
    const dir = toDir(angle);
    const perp = toDir(angle + Math.PI / 2);

    const lineCount = field.isMobile ? randInt(LINES_MIN_MOBILE, LINES_MAX_MOBILE) : randInt(LINES_MIN_DESKTOP, LINES_MAX_DESKTOP);
    const spacing = rand(PERP_SPACING_MIN, PERP_SPACING_MAX);
    const strokes = [];

    for (let i = 0; i < lineCount; i++) {
      const perpOffset = (i - (lineCount - 1) / 2) * spacing + rand(-PERP_JITTER, PERP_JITTER);
      const axisOffset = rand(-AXIS_JITTER, AXIS_JITTER);
      const start = {
        x: anchor.x + perp.x * perpOffset + dir.x * axisOffset,
        y: anchor.y + perp.y * perpOffset + dir.y * axisOffset,
      };

      const length = rand(LINE_LENGTH_MIN, LINE_LENGTH_MAX);
      const thickLen = Math.min(length * THICK_FRACTION, THICK_FRACTION_CAP);
      const thickEnd = { x: start.x - dir.x * thickLen, y: start.y - dir.y * thickLen };
      const end = { x: start.x - dir.x * length, y: start.y - dir.y * length };

      strokes.push({
        d: `M ${start.x} ${start.y} L ${thickEnd.x} ${thickEnd.y}`,
        width: rand(THICK_WIDTH_MIN, THICK_WIDTH_MAX),
        opacityFactor: 1,
      });
      strokes.push({
        d: `M ${thickEnd.x} ${thickEnd.y} L ${end.x} ${end.y}`,
        width: rand(THIN_WIDTH_MIN, THIN_WIDTH_MAX),
        opacityFactor: THIN_OPACITY_FACTOR,
      });

      if (Math.random() < FRAY_CHANCE) {
        const frayBase = {
          x: thickEnd.x + (end.x - thickEnd.x) * FRAY_START_FRACTION,
          y: thickEnd.y + (end.y - thickEnd.y) * FRAY_START_FRACTION,
        };
        for (let f = 0; f < FRAY_COUNT; f++) {
          const side = f === 0 ? -1 : 1;
          const frayAngle = angle + degToRad(side * FRAY_BASE_SPLIT_DEG + rand(-FRAY_ANGLE_JITTER_DEG, FRAY_ANGLE_JITTER_DEG));
          const frayDir = toDir(frayAngle);
          const frayLen = rand(FRAY_LENGTH_MIN, FRAY_LENGTH_MAX);
          const frayEnd = { x: frayBase.x - frayDir.x * frayLen, y: frayBase.y - frayDir.y * frayLen };
          strokes.push({
            d: `M ${frayBase.x} ${frayBase.y} L ${frayEnd.x} ${frayEnd.y}`,
            width: rand(THIN_WIDTH_MIN, THIN_WIDTH_MAX),
            opacityFactor: FRAY_OPACITY_FACTOR,
          });
        }
      }
    }

    return strokes;
  };

  const spawnCluster = (field, anchorOverride) => {
    const ctm = field.svg.getScreenCTM();
    const contentRect = getContentRect(field);
    const rect = field.svg.getBoundingClientRect();
    const scaleX = rect.width / 1000 || 1;
    const scaleY = rect.height / 1000 || 1;

    let anchor = anchorOverride;

    if (anchor) {
      // A click landed on the real text/links themselves — skip rather than
      // bury them further; everywhere else, honor the click as-is (its
      // reach gets truncated below same as any other cluster's).
      if (ctm) {
        const screen = new DOMPoint(anchor.x, anchor.y).matrixTransform(ctm);
        if (pointInRect(screen.x, screen.y, contentRect)) return;
      }
    } else {
      anchor = randomAnchor();
      if (ctm) {
        let screen = new DOMPoint(anchor.x, anchor.y).matrixTransform(ctm);
        let attempt = 0;
        while (attempt < ANCHOR_RETRIES && (pointInRect(screen.x, screen.y, contentRect) || anchorTooClose(field, screen, ctm))) {
          anchor = randomAnchor();
          screen = new DOMPoint(anchor.x, anchor.y).matrixTransform(ctm);
          attempt++;
        }
        // Still on the text or another cluster after every retry (a small/
        // crowded section can run out of clear room) — skip this cycle
        // rather than force it; the next maintenance tick tries again from
        // scratch.
        if (pointInRect(screen.x, screen.y, contentRect) || anchorTooClose(field, screen, ctm)) return;
      }
    }

    const strokes = buildCluster(field, anchor, scaleX, scaleY)
      .map((stroke) => truncateStroke(stroke, ctm, contentRect))
      .filter(Boolean);
    if (strokes.length === 0) return; // every stroke got truncated away to nothing

    const opacityBase = rand(OPACITY_MIN, OPACITY_MAX);
    const elements = strokes.map(({ d, width, opacityFactor }) => {
      const el = document.createElementNS(SVG_NS, "path");
      el.setAttribute("class", "ambient-line__stroke");
      el.setAttribute("d", d);
      el.style.strokeWidth = `${width}px`;
      el.style.opacity = "0";
      field.svg.appendChild(el);
      return { el, targetOpacity: opacityBase * opacityFactor };
    });

    // Flips opacity to its real target one frame after insertion, so the
    // browser has a committed opacity:0 state to transition away from
    // instead of snapping straight to the target with no visible snap-in.
    // transitionDuration is set here rather than fixed in the SCSS because
    // snap-in and vanish intentionally run at different speeds.
    requestAnimationFrame(() => {
      elements.forEach(({ el, targetOpacity }) => {
        el.style.transitionDuration = `${SNAP_MS}ms`;
        el.style.opacity = String(targetOpacity);
      });
    });

    const cluster = { anchor, elements };
    field.clusters.push(cluster);

    setTimeout(() => {
      elements.forEach(({ el }) => {
        el.style.transitionDuration = `${VANISH_MS}ms`;
        el.style.opacity = "0";
        el.style.filter = `blur(${VANISH_BLUR_PX}px)`;
      });
      setTimeout(() => {
        elements.forEach(({ el }) => el.remove());
        const idx = field.clusters.indexOf(cluster);
        if (idx !== -1) field.clusters.splice(idx, 1);
      }, VANISH_MS);
    }, SNAP_MS + rand(HOLD_MIN_MS, HOLD_MAX_MS));
  };

  const rerollTarget = (field) => {
    field.targetCount = randInt(MIN_CLUSTERS, field.maxCount);
    setTimeout(() => rerollTarget(field), rand(TARGET_REROLL_MIN_MS, TARGET_REROLL_MAX_MS));
  };

  const initField = (svg) => {
    const isMobile = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT}px)`).matches;
    const field = {
      svg,
      clusters: [],
      isMobile,
      maxCount: isMobile ? MAX_CLUSTERS_MOBILE : MAX_CLUSTERS_DESKTOP,
      angleDeg: rand(0, 360), // one prevailing direction per field, fixed for the page's lifetime
      targetCount: 0,
    };
    rerollTarget(field);
    // A field hidden behind a closed nav overlay just sits idle here (the
    // checkVisibility guard skips it) rather than spawning and despawning
    // clusters no one can see — cheap to skip given how short a cluster's
    // whole life now is, and it reaches a populated look within one
    // maintenance tick of actually becoming visible anyway.
    setInterval(() => {
      if (!field.svg.checkVisibility(VISIBILITY_OPTS)) return;
      if (field.clusters.length < field.targetCount) spawnCluster(field);
    }, MAINTAIN_INTERVAL_MS);
    return field;
  };

  // Fixed for the page's lifetime: one field per container present at load.
  // Nothing inserts or removes .ambient-line containers themselves — only
  // the clusters inside each one come and go.
  const fields = Array.from(document.querySelectorAll(".ambient-line"), initField);

  // No more hover/proximity — there's no continuous speed left to turn up.
  // A click spawns an immediate burst right at the click point instead of
  // boosting an existing one: the reader causes the impact, rather than
  // speeding up something already moving.
  window.addEventListener("pointerdown", (e) => {
    for (const field of fields) {
      if (!field.svg.checkVisibility(VISIBILITY_OPTS)) continue;
      const rect = field.svg.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) continue;
      if (field.clusters.length >= field.maxCount) continue;
      const ctm = field.svg.getScreenCTM();
      if (!ctm) continue;
      const local = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
      spawnCluster(field, { x: local.x, y: local.y });
    }
  });
})();
