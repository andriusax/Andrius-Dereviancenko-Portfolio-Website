// Work list hover -> crossfades the matching thumbnail in the left-hand
// preview panel (desktop only; see .work__preview in _work.scss).
(() => {
  const links = document.querySelectorAll(".work-list__link[data-project]");
  const images = document.querySelectorAll(".work__preview-image[data-project]");
  if (!links.length || !images.length) return;

  const show = (slug) => {
    images.forEach((img) => img.classList.toggle("is-active", img.dataset.project === slug));
  };

  links.forEach((link) => {
    link.addEventListener("mouseenter", () => show(link.dataset.project));
    link.addEventListener("focus", () => show(link.dataset.project));
  });
})();
