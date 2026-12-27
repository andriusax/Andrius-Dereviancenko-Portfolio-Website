// Values hand-duplicated across multiple fx/navbar scripts, collected here
// so there's one place to retune instead of several. Loaded first (see
// default.html) so every consumer below can read window.FX directly.
//
// MOBILE_BREAKPOINT still has a separate, by-hand copy in
// _sass/_variables.scss's $breakpoint-mobile — there's no build step to
// share a constant between Sass and JS, so that one stays manual.
window.FX = {
  MOBILE_BREAKPOINT: 767,
  HOLD_MIN_MS: 1600,
  HOLD_MAX_MS: 3200,
  MAGNETIC_SELECTOR: ".magnetic",
};
