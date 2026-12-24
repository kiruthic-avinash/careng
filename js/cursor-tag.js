// Shared hover tag. Any element with data-tag="Name" shows that name in a
// small tag beside the cursor. The element gets .is-tagged while it is named.
// Touch: tapping a part shows its tag. Keyboard: focusing one does.
// A canvas can stand for many parts by changing its data-tag as the cursor moves.
(() => {
  const tag = document.createElement("div");
  tag.className = "cursor-tag";
  tag.setAttribute("aria-hidden", "true"); // parts carry their own aria-label
  document.body.append(tag);
  let current = null;

  const hide = () => {
    tag.classList.remove("is-on");
    current?.classList.remove("is-tagged");
    current = null;
  };

  const show = (el, x, y, gap = 10) => {
    if (el !== current || tag.textContent !== el.dataset.tag) {
      hide();
      current = el;
      el.classList.add("is-tagged");
      tag.textContent = el.dataset.tag;
      tag.classList.add("is-on");
    }
    // Above and right of the point, kept inside the window.
    const left = Math.max(8, Math.min(x + 14, innerWidth - tag.offsetWidth - 8));
    const top = Math.max(8, y - tag.offsetHeight - gap);
    tag.style.transform = `translate(${left}px, ${top}px)`;
  };

  const partAt = (e) => e.target.closest?.("[data-tag]");

  document.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const el = partAt(e);
    if (el && !el.classList.contains("is-open")) show(el, e.clientX, e.clientY);
    else hide();
  });

  document.addEventListener("pointerup", (e) => {
    if (e.pointerType === "mouse") return;
    // Not e.target: phones nudge that towards nearby links
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-tag]");
    if (!el || (el === current && tag.textContent === el.dataset.tag) || el.closest("a")) hide();
    else show(el, e.clientX, e.clientY, 26);
  });

  document.addEventListener("focusin", (e) => {
    const el = partAt(e);
    if (!el || !e.target.matches(":focus-visible")) return;
    const box = el.getBoundingClientRect();
    show(el, box.x + box.width / 2, box.y + box.height / 2);
  });

  document.addEventListener("focusout", (e) => { if (partAt(e) === current) hide(); });
  document.addEventListener("click", (e) => { if (partAt(e)?.closest("a")) hide(); });
  document.documentElement.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") hide(); });
  addEventListener("scroll", hide, { passive: true });
  addEventListener("pageshow", hide);
})();
