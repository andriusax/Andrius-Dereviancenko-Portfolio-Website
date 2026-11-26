// Film-grain overlay, self-injecting — drop the script tag in and it adds
// itself to the page. All the actual animation is CSS (@keyframes grain in
// _animations.scss); this just creates the element.
(() => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const el = document.createElement("div");
  el.className = "grain";
  el.setAttribute("aria-hidden", "true");
  document.body.appendChild(el);
})();
