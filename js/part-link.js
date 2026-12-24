// Clickable car parts are plain links. This plays the part's opening
// movement (see .part-link.is-open in the CSS) before following the link.
(() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const links = document.querySelectorAll(".part-link");
  let timer;

  // Phones nudge a tap towards the nearest link, so tapping a small part next
  // to a clickable one would open it. The event's target is already nudged, but
  // its position is not, so look up what is really under the finger.
  let tapped = null;
  document.addEventListener("pointerup", (e) => {
    tapped = e.pointerType === "mouse" ? null
      : document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-tag]");
  }, true);
  document.addEventListener("click", (e) => {
    const link = e.target.closest?.(".part-link");
    if (link && tapped && tapped !== link) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    tapped = null;
  }, true);

  links.forEach((link) => link.addEventListener("click", (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || reduced.matches) return;
    e.preventDefault();
    clearTimeout(timer);
    link.classList.add("is-open");
    timer = setTimeout(() => { location.href = link.href.baseVal; }, 460);
  }));

  // Close it again when the browser restores this page on Back.
  addEventListener("pageshow", () => {
    clearTimeout(timer);
    links.forEach((link) => link.classList.remove("is-open"));
  });
})();
