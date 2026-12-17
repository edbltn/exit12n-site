// The "see full list" page (Eric, December 17th, 2026): every proposal the results page ranks, on one page with no pager,
// in the results' own order, each with its name, where it is along the ramp and its votes. Run: node --test results/full-list.test.mjs
// Made-up proposals and votes only; no live data.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { build } from "./charts/model.js";
import { rankedRowHtml, rankedRows } from "./ranked.js";

const here = (p) => new URL(p, import.meta.url);
const read = (p) => readFileSync(here(p), "utf8");
const data = JSON.parse(read("./personas.json"));
const park = JSON.parse(read("./charts/park.json"));

/** 37 made-up proposals (more than a results page of twenty), each its own name, along the ramp or off it, with votes. */
function madeUp() {
  return Array.from({ length: 37 }, (_, i) => {
    const at = park.ramp[i % park.ramp.length];
    const off = i % 9 === 8;
    const voters = (n, dir) => Array.from({ length: n }, (_, k) => ({ voterId: `v${i}-${dir}-${k}`, dir }));
    return {
      id: `made-up-${String(i).padStart(2, "0")}`, kind: "point", typeId: "food-truck", label: `Made-up proposal ${String(i).padStart(2, "0")}`,
      widthM: 7, color: "#a75f1b", coords: [off ? [4000 + i, 4000] : [at[0], at[1], 0]], authorId: "a", createdAt: 1, existing: null, note: null,
      votes: [...voters(1 + (i % 6), 1), ...voters(i % 3, -1)], conditionalVotes: 0,
    };
  });
}

const groups = () => build(madeUp(), park).groups;
const rows = () => rankedRows(groups(), data, park);
const table = () => `<table>${rows().map((r) => rankedRowHtml(r, 6)).join("")}</table>`;

test("the full list has a row for every ranked proposal, in the order the results rank them", () => {
  const all = rows();
  assert.equal(all.length, 37);
  assert.deepEqual(all.map((r) => r.no), all.map((_, i) => i + 1));
  const net = all.map((r) => r.for - r.against);
  assert.deepEqual(net, [...net].sort((a, b) => b - a), "most net votes first, as the results rank");
  assert.deepEqual(all.map((r) => r.id), build(madeUp(), park).ranked.map((g) => g.id));
});

test("each row carries the name, the place along the ramp and the votes", () => {
  const all = rows();
  for (const r of all) {
    assert.match(r.name, /^Made-up proposal \d\d$/);
    assert.ok(r.place.length > 0, "a place");
    assert.equal(typeof r.for, "number");
    assert.equal(typeof r.against, "number");
  }
  assert.ok(all.some((r) => r.place === "Off the ramp"), "a proposal off the ramp says so");
  assert.ok(all.some((r) => /^(South end|Mid-ramp|Crest|North end): \d+ m/.test(r.place)), "a proposal on the ramp says where");
  const html = table();
  assert.equal((html.match(/<tr>/g) ?? []).length, 37);
  for (const r of all) {
    assert.ok(html.includes(`>${r.name}</a>`), r.name);
    assert.ok(html.includes(`https://exit12n.org/map/?p=${r.id}`), "links to the proposal on the map");
  }
  assert.ok(html.indexOf("Made-up proposal") < html.lastIndexOf("Made-up proposal"));
  assert.ok(html.includes('target="_top"'), "opens the map at top level, as the results page does");
});

test("the list page shows everything at once: no pager, no paging code", () => {
  const page = read("./full-list/index.html");
  assert.doesNotMatch(page, /class="pages"|data-page|Show all|Next<\/button>/);
  assert.match(page, /<table class="top" id="full"/);
  assert.match(page, /<script type="module" src="page\.js/);
  assert.doesNotMatch(read("./full-list/page.js"), /pageOf|perPage|data-page/);
});

test("the results page links to it as 'see full list', opening at top level (it works inside the front page's frame)", () => {
  const page = read("./index.html");
  const link = /<a\b[^>]*id="see-full-list"[^>]*>([^<]*)<\/a>/.exec(page);
  assert.ok(link, "a link with id see-full-list");
  assert.equal(link[1].trim(), "see full list");
  assert.match(link[0], /href="full-list\/"/);
  assert.match(link[0], /target="_top"/);
});

test("the list says 'proposals', never 'drawings'", () => {
  for (const f of ["./full-list/index.html", "./full-list/page.js", "./ranked.js"]) assert.doesNotMatch(read(f), /drawing/i, f);
});
