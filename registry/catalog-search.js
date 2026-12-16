// plugins.homatic.app search: filters the server-rendered list by each item's data-search text.
// No network, no HTML building (Trusted Types are enforced); without this script every plugin is listed.
"use strict";
document.addEventListener("DOMContentLoaded", () => {
  const box = document.querySelector(".search");
  const input = document.getElementById("q");
  const count = document.getElementById("count");
  const empty = document.getElementById("empty");
  const items = [...document.querySelectorAll(".plugins > [data-search]")];
  if (!box || !input || !count || !empty) return;

  const apply = () => {
    const terms = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const item of items) {
      const hit = terms.every((t) => item.dataset.search.includes(t));
      item.hidden = !hit;
      if (hit) shown++;
    }
    const total = `${items.length} plugin${items.length === 1 ? "" : "s"}`;
    count.textContent = terms.length ? `${shown} of ${total}` : total;
    empty.hidden = shown > 0;
    const url = new URL(location.href);
    if (terms.length) url.searchParams.set("q", input.value.trim()); else url.searchParams.delete("q");
    history.replaceState(null, "", url);
  };

  box.hidden = false;
  input.value = new URLSearchParams(location.search).get("q") ?? "";
  input.addEventListener("input", apply);
  apply();
});
