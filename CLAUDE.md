# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
bundle install              # install Jekyll + plugins (first run / after Gemfile changes)
bundle exec jekyll serve    # dev server at http://localhost:4000, rebuilds on file changes
bundle exec jekyll serve --livereload   # same, plus auto-refresh in the browser
bundle exec jekyll build    # one-off production build into _site/ (matches the deploy workflow)
```

There is no JS/CSS build step, no linter, and no test suite — `assets/js/**/*.js` and `_sass/**/*.scss` are hand-written and served/compiled directly by Jekyll (Sass via its built-in `sass_dir` option, compressed in `_config.yml`). The only correctness check available is loading pages in a browser.

Deploy is automatic: `.github/workflows/jekyll.yml` builds with `bundle exec jekyll build` and publishes `_site/` to GitHub Pages on every push to `master`. There's no staging environment — a push to `master` is live.

## Architecture

Static Jekyll site (Ruby/Liquid), zero JS frameworks and zero bundler — every script is vanilla JS loaded via a plain `<script src>` tag, in dependency order, from `_layouts/default.html`. Keep it that way; don't introduce a bundler or a frontend framework for a single feature.

**Sass**: `assets/css/main.scss` is the only entry point, `@use`-ing one partial per concern from `_sass/`. `@use` does not transitively propagate — `_variables.scss` defines the `desktop`/`mobile` breakpoint mixins, and any *other* partial that calls them needs its own `@use "variables" as *;` line; importing it once in `main.scss` is not enough.

**Pages vs. layouts vs. includes**: top-level `.html` files (`index.html`, `contact.html`, `work.html`, `work-web.html`, `work-audio.html`, `about.html`) are the actual routed pages, each `layout: default`. `_layouts/project.html` renders one project (from the `_projects` collection) and `_layouts/work-category.html` renders a discipline's project list (shared by `work-web.html`/`work-audio.html`, which differ only in their `discipline:` front matter). `_includes/navbar.html` (site header + the full-screen nav overlay) is pulled into every page via `default.html`, before `{{ content }}`.

**Content model**: projects live in `_projects/*.md`, output via `permalink: /work/:path/`, with `discipline: Web Development` / `discipline: Audio` front matter splitting them between the two work-category pages (filtered + sorted by `order` in `work-category.html`). Site-wide settings (email, Instagram, CV link, About text/photo) live in `_data/site.yml`, not in front matter.

**Pages CMS** (`.pages.yml`, https://pagescms.org) is the content-editing UI actually in use — edits there commit straight to this repo. Two separate media libraries exist (`images` → `assets/images/uploads`, `documents` → `assets/files`) because a field's `path` must live inside its own library's `input` folder; a single shared library with a field pointing elsewhere fails uploads silently. The Work collection's image fields have exact-pixel-size contracts stated in their CMS labels (cover 1800×1438, hero banner 1800×1050) — they render at that size with no cropping, so mismatched uploads will look wrong, not just appear clipped.

**Theming**: the live palette is CSS custom properties (`--color-bg`, `--color-accent`, etc.) defined per-theme in `_sass/_variables.scss` via `:root[data-theme="..."]` overrides. `assets/js/color-switcher.js` sets that attribute and persists the choice to `localStorage`; it does not touch any other state. Effects that need the current accent color should read the custom property, never hardcode a palette color.

**fx effects** (`assets/js/fx/*.js` + matching sections of `_sass/_animations.scss`): each effect is self-contained and independently removable, always gated behind `prefers-reduced-motion: reduce`. Two integration patterns are in use —
- *Liquid-rendered host*: a near-empty element comes from an `_includes/*.html` partial (e.g. `ambient-line.html`), and the JS populates/animates it at runtime. Used when an effect needs a specific, per-section position in the page's own layout.
- *Pure-JS, opt-in by marker class*: the script creates all of its own elements and appends them to `document.body` (e.g. `reactive-shapes.js`, `cursor.js`), early-returning unless a page carries a marker class like `.reactive-shapes-host`. Used for page-agnostic overlays that don't need per-section placement.

`/playground/` (`playground.html`, not linked from nav) is a living demo of every fx effect with a paragraph describing current behavior — when changing an effect's behavior, update its section there too, or the demo page silently goes stale.

**Ambient line** (`_includes/ambient-line.html` + `assets/js/fx/ambient-line.js` + `.ambient-line`/`.ambient-line__stroke` in `_animations.scss`) is the most structurally involved effect, worth understanding before touching: every `.ambient-line` container found in the DOM (one inside `navbar.html`'s nav overlay, one in each host page's own markup — About's copy is desktop-only, hidden on mobile via a page-specific CSS rule in `_about.scss` rather than a JS gate) gets its own fully independent "field" — its own randomized prevailing angle, its own population timers, never synced to another. A field is a scattered population of "clusters" (3-6 parallel straight lines on desktop, 2-4 on mobile, sharing one leading edge and tapering from a bold flat-cut edge to a thin, fraying tail) that snap in, hold briefly, then fade-and-blur out, on independent timers maintained by one lightweight `setInterval` per field (no continuous per-frame animation runs anywhere in this file). Before placing a new cluster, its anchor point is checked against two things: proximity to other active clusters (keeps the population visually scattered rather than clumped), and whether it falls inside the bounding box of every *other* sibling element inside its host container, i.e. the section's actual heading/paragraph/links (a random spawn retries elsewhere; a click landed right on the text is just skipped). An anchor-only check isn't enough on its own to keep the text clean, though: a line can run 140-560 units long, easily reaching into the text from an anchor nowhere near it, and since every cluster in a field trails the same one prevailing angle, rejecting a whole cluster for that would blind off most of one side of the page rather than just the text itself. So after a valid anchor is picked, every individual stroke is independently truncated (a Liang-Barsky clip, reused for its actual clip parameter rather than as a yes/no test) right where it would first reach the content rect, instead of the cluster being discarded. If you change the cluster geometry (lengths, fray offshoots, the field's angle range), re-verify both halves still hold — not just that an anchor avoids the text, but that no stroke's *reach* does either.

**Nav word stretch effect** (`HOME`/`WORK`/`ABOUT`/`CONTACT` + the WORK submenu, in `_includes/navbar.html` + `_sass/_navbar.scss` + `assets/js/navbar.js`) is a fragile, heavily-tuned area — read the existing CSS comments in `_navbar.scss` in full before changing it, not just the selectors you think you need. The load-bearing techniques:
- Each word splits one letter into `.stretch-letter` (outer, reserves layout width only) + `.stretch-letter__glyph` (inner, applies `scaleX()` only) — combining both jobs on one element lets `scaleX` magnify empty centering padding, breaking the resting-vs-hover width match.
- A hidden `.nav-overlay__ghost` copy of each word reserves stable hover-trigger layout space; the real `.nav-overlay__visible` word sits absolutely positioned on top of it and can resize freely without the hover zone itself changing size (which would otherwise flip hover on/off every frame at the boundary).
- Gruppo has no real bold face, so "bold" is faked via multi-directional `text-shadow` (the `stretch-letter-shadow()` Sass function, 8 offset directions so curved letters thicken as evenly as straight ones), with the horizontal component divided by the glyph's own `scaleX` factor to cancel the stretch back out. That division has a real sub-pixel floor (roughly 0.23px) below which browsers round the offset away to nothing, silently killing the effect — if retuning any of these values, check what the *divided* value actually computes to, not just whether the pre-division target looks reasonable, and verify with a plain unzoomed screenshot at real size (a heavily zoomed close-up makes a value that's about to round away to nothing look fine).
- The WORK submenu's own letter-matching values are tuned but still user-disputed as of the last session that touched them — don't treat their current numbers as validated the way the main four words' are.

## Known Liquid/Jekyll gotchas

- Liquid does **not** support the bare `blank`/`empty` keywords (that's Shopify-only) — `{% if foo != blank %}` silently misbehaves. Use `{% if foo and foo != "" %}`.
- Liquid `{% if %}` does not support parentheses, so a compound `A and B or C and D` does not reliably group the way it would in most languages. Mixing more than one `and`/`or` in one condition is a real bug risk — break it into explicit `{% assign flag = true/false %}` steps instead.
- `.site-header` must stay a higher z-index than `.nav-overlay` or the open nav toggle gets buried under the overlay and becomes unclickable.
