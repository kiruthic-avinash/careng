// Remember which view the hood was opened from, here and on the engine page.
if (new URLSearchParams(location.search).get("from") === "front") {
  document.querySelector(".back").href = "front.html";
  document.querySelector("#engine").setAttribute("href", "engine.html?from=front");
}
