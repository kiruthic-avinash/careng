// The switch is three plain links, so it works without this script.
// This adds the thumb sliding across before the next page loads,
// and left/right arrow keys to step between stages.
(() => {
  const sw = document.querySelector(".switch");
  const links = [...sw.querySelectorAll("a")];
  const current = links.findIndex((a) => a.hasAttribute("aria-current"));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let timer;

  const show = (stage) => {
    sw.dataset.stage = stage;
    links.forEach((a, i) => a.classList.toggle("is-on", i === stage));
  };

  const go = (stage) => {
    clearTimeout(timer);
    show(stage);
    document.body.classList.toggle("is-leaving", stage !== current);
    if (stage === current) return;
    timer = setTimeout(() => { location.href = links[stage].href; }, reduced.matches ? 0 : 240);
  };

  links.forEach((a, i) => a.addEventListener("click", (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    go(i);
  }));

  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    const next = Number(sw.dataset.stage) + step;
    if (!step || !links[next]) return;
    e.preventDefault();
    go(next);
  });

  // Browsers can restore a page from memory on Back, mid-slide. Reset it.
  addEventListener("pageshow", () => {
    clearTimeout(timer);
    show(current);
    document.body.classList.remove("is-leaving");
  });
})();
