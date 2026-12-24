// Shows one chapter at a time. The address keeps the chapter (#name), so
// links to a chapter, Back and Forward all work. A link to a section inside a
// chapter opens that chapter and scrolls to the section.
(() => {
  const show = () => {
    const chapters = [...document.querySelectorAll(".chapter")];
    const target = location.hash.length > 1 ? document.getElementById(location.hash.slice(1)) : null;
    const wanted = target?.closest(".chapter") ?? chapters[0];
    chapters.forEach((c) => { c.hidden = c !== wanted; });
    document.querySelectorAll(".chapters a").forEach((a) => {
      if (a.hash === "#" + wanted.id) {
        a.setAttribute("aria-current", "page");
        a.scrollIntoView({ block: "nearest", inline: "nearest" });
      } else {
        a.removeAttribute("aria-current");
      }
    });
    if (target && target !== wanted) target.scrollIntoView();
    else scrollTo(0, 0);
  };
  addEventListener("hashchange", show);
  show();

  // Mark the section being read in a chapter's own row of links
  document.querySelectorAll(".jump nav").forEach((bar) => {
    const links = [...bar.querySelectorAll("a")];
    const reading = new IntersectionObserver((entries) => {
      const now = entries.find((e) => e.isIntersecting);
      if (!now) {
        // Back above the first section: nothing is being read yet
        const first = document.getElementById(links[0].hash.slice(1));
        if (first.getBoundingClientRect().top > innerHeight * 0.41) {
          links.forEach((a) => a.removeAttribute("aria-current"));
          bar.scrollLeft = 0;
        }
        return;
      }
      links.forEach((a) => {
        if (a.hash !== "#" + now.target.id) return a.removeAttribute("aria-current");
        a.setAttribute("aria-current", "true");
        bar.scrollLeft = a.offsetLeft - (bar.clientWidth - a.offsetWidth) / 2;
      });
    }, { rootMargin: "-40% 0px -59%" });
    links.forEach((a) => reading.observe(document.getElementById(a.hash.slice(1))));
  });

  if (new URLSearchParams(location.search).get("from") === "front") {
    // Keep the view the hood was opened from, whichever page comes next
    document.querySelectorAll('a[href*=".html"]').forEach((a) => {
      const url = new URL(a.href);
      url.searchParams.set("from", "front");
      a.href = url;
    });
  }
})();
