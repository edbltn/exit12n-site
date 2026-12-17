// The full list (Eric, December 17th, 2026; the results page's "see full list"): every proposal its "Proposals by votes"
// ranks, all on this page, no pages. The same rows as the results (ranked.js), the same live data (live.js), and the same
// who and where the address keeps (#for=...&in=...), so the list is the one the results page was showing.
import { build } from "../charts/model.js";
import { parseHash } from "../filters.js";
import { watch } from "../live.js";
import { mostVotes, rankedRowHtml, rankedRows } from "../ranked.js";
import { keep } from "../views.js?v=20261213b";

const $ = (id) => document.getElementById(id);
const json = (path) => fetch(path).then((r) => r.json());
const [data, park] = await Promise.all([json("../personas.json"), json("../charts/park.json")]);
const { who, where: at } = parseHash(location.hash, data.personas, data.sections, data.aliases);
const narrowed = who.length < data.personas.length || at.length < data.sections.length;
$("back").href = `../${location.hash}`;

function show(subs) {
  const model = build(subs, park);
  const rows = rankedRows(keep(model.groups, data, who, at), data, park);
  const most = mostVotes(rows);
  const once = rows.length < keep(model.items, data, who, at).length ? " Where people proposed the same thing in the same place, we show it once." : "";
  const kept = narrowed ? ` Narrowed to what the results page had switched on; <a href="${location.pathname}">show them all</a>.` : "";
  $("summary").innerHTML = rows.length ? `${rows.length} ${rows.length === 1 ? "proposal" : "proposals"}, most votes first.${once}${kept}` : `Nothing here yet.${kept}`;
  $("full").tBodies[0].innerHTML = rows.map((r) => rankedRowHtml(r, most)).join("");
}
await watch(show, $("status"));
