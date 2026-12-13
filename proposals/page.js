// Every proposal by itself, in order along the ramp (Eric, December 13th, 2026), with the results page's live data,
// sections and vote bars.
import { build } from "../results/charts/model.js";
import { esc, mapLink, watch } from "../results/live.js";
import { voteWords } from "../results/offers.js";
import { halfBar } from "../results/views.js?v=20261213b";
import { csv, listed } from "./list.js";

const $ = (id) => document.getElementById(id);
const json = (path) => fetch(path).then((r) => r.json());
const [{ sections }, park] = await Promise.all([json("/results/personas.json"), json("/results/charts/park.json")]);
let file = null; // the CSV's address, replaced with the data

function show(subs) {
  const list = listed(build(subs, park).items, sections, park);
  const off = list.filter((x) => x.section.off).reduce((n, x) => n + x.rows.length, 0);
  $("summary").textContent = subs.length ? `${subs.length} ${subs.length === 1 ? "proposal" : "proposals"}: ${subs.length - off} on the ramp and ${off} off it.` : "Nothing is proposed yet.";
  const most = Math.max(1, ...list.flatMap((x) => x.rows.map((r) => Math.max(r.for, r.against))));
  const bar = (n) => `<i style="width:${halfBar(n, most)}%"></i>`;
  $("list").innerHTML = list.map(({ section, rows }) => `<section aria-labelledby="in-${section.id}"><h2 id="in-${section.id}">${esc(section.long)}</h2>` +
    `<table class="top"><thead><tr><th scope="col">Proposal</th><th scope="col" class="n"><span class="vk-against">Against</span> &middot; <span class="vk-for">For</span></th></tr></thead><tbody>` +
    rows.map((r) => `<tr><td><a href="${mapLink(r.id)}">${esc(r.name)}</a><span class="at">${esc(r.place)}</span></td>` +
      `<td class="votes" aria-label="${esc(voteWords(r.for, r.against))}"><div class="bars"><span class="against">${r.against ? `<b>${r.against}</b>${bar(r.against)}` : ""}</span><span class="for">${r.for ? `${bar(r.for)}<b>${r.for}</b>` : ""}</span></div></td></tr>`).join("") +
    `</tbody></table></section>`).join("");
  if (file) URL.revokeObjectURL(file);
  file = URL.createObjectURL(new Blob(["﻿", csv(list, mapLink)], { type: "text/csv;charset=utf-8" })); // the mark makes Excel read accents
  $("csv-link").href = file;
  $("csv").hidden = !subs.length;
}
await watch(show, $("status"));
