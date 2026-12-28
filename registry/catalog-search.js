// plugins.homatic.app search: filters the server-rendered list by each item's data-search text, and fills in the
// download counts (list and plugin pages) from /stats.json. No HTML building (Trusted Types are enforced), text only;
// without this script every plugin is listed, without search and counts.
"use strict";
document.addEventListener("DOMContentLoaded", () => {
  const counters = document.querySelectorAll("[data-downloads]");
  if (counters.length) {
    fetch("/stats.json").then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then((stats) => {
      for (const el of counters) {
        const n = Number(stats[el.dataset.downloads] ?? 0);
        el.querySelector("dd").textContent = Number.isSafeInteger(n) ? n.toLocaleString("en") : "–";
        el.hidden = false;
      }
    }).catch(() => {});
  }

  const box = document.querySelector(".search");
  const input = document.getElementById("q");
  const count = document.getElementById("count");
  const empty = document.getElementById("empty");
  const emptyQuery = document.getElementById("empty-q");
  const items = [...document.querySelectorAll(".plugins > [data-search]")];
  if (!box || !input || !count || !empty || !emptyQuery) return;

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
    emptyQuery.textContent = input.value.trim();
    const url = new URL(location.href);
    if (terms.length) url.searchParams.set("q", input.value.trim()); else url.searchParams.delete("q");
    history.replaceState(null, "", url);
  };

  box.hidden = false;
  input.value = new URLSearchParams(location.search).get("q") ?? "";
  input.addEventListener("input", apply);
  apply();
});
