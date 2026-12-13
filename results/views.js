// Round 11's two views as pure functions (no DOM; `node views.test.mjs` checks them): the rankings (proposals by votes,
// the same merged by type, every drawing as a square shaded by its votes) and the bubbles along the ramp (sized by the
// area each asks for, opacity by votes, the voted paths as streams, a zoom window). Both read what the filters keep.
import { sectionOf } from "./filters.js";

/** Where a drawing or a proposal is, in the terms sectionOf reads: a drawing keeps it in `at`, a proposal on itself. */
const loc = (x) => ("at" in x ? { on: !!x.at, s: x.at?.s, s1: x.at?.s1 } : x);
const ids = (x) => (x.members ? x.members.map((m) => m.id) : [x.id]);

/** The first group on that a drawing or proposal serves (its kinds, or a proposal featured for it); null when none. */
export function groupOf(x, data, who) {
  const on = data.personas.filter((p) => who.includes(p.id));
  const star = on.find((p) => (data.featured?.[p.id] ?? []).some((id) => ids(x).includes(id)));
  return (star ?? on.find((p) => p.kinds.includes(x.typeId)))?.id ?? null;
}

/** What the filters keep: drawings or proposals some group on serves, in a section (or off the ramp) that is on. */
export function keep(list, data, who, at) {
  return list.filter((x) => groupOf(x, data, who) && at.includes(sectionOf(loc(x), data.sections)));
}

/** The drawings merged by type, ranked by votes: the distinct people for (and against) across all of a type's drawings. */
export function byType(items, kinds) {
  const rows = new Map();
  for (const it of items) {
    const r = rows.get(it.typeId) ?? { typeId: it.typeId, label: kinds[it.typeId]?.label ?? it.typeId.replace(/-/g, " "), drawings: 0, pros: new Set(), cons: new Set() };
    r.drawings++;
    for (const v of it.votesFor) r.pros.add(v);
    for (const v of it.votesAgainst) r.cons.add(v);
    rows.set(it.typeId, r);
  }
  return [...rows.values()]
    .map(({ pros, cons, ...r }) => ({ ...r, for: pros.size, against: cons.size, net: pros.size - cons.size }))
    .sort((a, b) => b.for - a.for || b.net - a.net || b.drawings - a.drawings || a.label.localeCompare(b.label));
}

/** The shade step for a number of people for: 0 none, 1, 2, 3, 4 for four or more. */
export const voteStep = (n) => Math.max(0, Math.min(4, n | 0));

/** A bubble's radius: area-true (by the square root of the area), the biggest area at rMax, never below rMin. */
export function radius(area, maxArea, rMax, rMin = 3) {
  return Math.max(rMin, rMax * Math.sqrt(Math.max(0, area) / Math.max(1e-9, maxArea)));
}

/** The zoom window [a, b] along a ramp of length L: inside it, at least minW wide (kept centred when it grows). */
export function clampWindow(a, b, L, minW = 100) {
  if (b < a) [a, b] = [b, a];
  if (b - a >= L) return [0, L];
  if (b - a < minW) { const c = (a + b) / 2; a = c - minW / 2; b = c + minW / 2; }
  const w = b - a;
  if (a < 0) return [0, w];
  if (b > L) return [L - w, L];
  return [a, b];
}

/** What the chart along the ramp draws, from the proposals the filters keep: point proposals on the ramp (not removals)
 *  as bubbles, line proposals on the ramp that someone voted for as streams; each in the colour of the first group on it
 *  serves. `off`: how many kept proposals stand off the ramp (not drawn: they have no place along it). */
export function alongRamp(groups, data, who, at) {
  const kept = keep(groups, data, who, at);
  const dress = (g) => {
    const groupId = groupOf(g, data, who);
    const p = data.personas.find((q) => q.id === groupId);
    const areaM2 = Math.max(...g.members.map((m) => m.areaM2 ?? 0));
    const widthM = Math.max(...g.members.map((m) => m.widthM ?? 0));
    return { ...g, groupId, colour: p.colour, colourDark: p.colourDark, areaM2, widthM, mid: (g.s + g.s1) / 2 };
  };
  return {
    bubbles: kept.filter((g) => g.on && g.kind === "point" && !/^remove-/.test(g.typeId)).map(dress).filter((b) => b.areaM2 > 0),
    streams: kept.filter((g) => g.on && g.kind === "line" && g.for > 0).map(dress),
    off: kept.filter((g) => !g.on).reduce((n, g) => n + g.members.length, 0), // each proposal, not each entry
  };
}

/** A name on 1, 2 ... up to `most` lines, each as even as its words allow: [{ lines, w }], `measure` giving a text's width. */
export function wraps(name, measure, most) {
  const words = name.split(" ");
  const split = (from, n) => { // the narrowest way to set words[from..] on n lines
    if (n === 1) { const t = words.slice(from).join(" "); return { lines: [t], w: measure(t) }; }
    let best = null;
    for (let k = from + 1; k <= words.length - n + 1; k++) {
      const head = words.slice(from, k).join(" "), rest = split(k, n - 1), w = Math.max(measure(head), rest.w);
      if (!best || w < best.w) best = { lines: [head, ...rest.lines], w };
    }
    return best;
  };
  return Array.from({ length: Math.min(most, words.length) }, (_, k) => split(0, k + 1));
}

/** Every thing with its name, so none needs a hover (Ira, 12/13). Each keeps its own place along the ramp and, in the
 *  order given, moves away from the line until it and its name touch nothing already set. A thing is a circle { cx, r }
 *  or a band { x0, x1, r } (its ends, and half its thickness). The name goes inside a circle that holds it; else right beside, left
 *  beside or past the thing, whichever ends nearest the line; nearer its own thing than any other, and inside [0, W].
 *  Its `anchor` is the side its lines share: the one by its thing, or their middle.
 *  Returns, per id, how far the thing's middle is from the start (`d`) and its name's lines and box (d0 to d1). */
export function settle(things, W, measure, lineH) {
  const OWN = 3, OTHER = 8, BESIDE = 7, EDGE = 2; // pixels: a name to its own thing, to another thing, to another name, to the chart's edge
  const solids = [], names = [], out = new Map();
  // Each of these gives the stretch [from, to] of distances that something already set rules out, or null.
  const across = (p, x0, x1) => ("cx" in p ? Math.max(0, x0 - p.cx, p.cx - x1) : Math.max(0, x0 - p.x1, p.x0 - x1));
  const reach = (p, dx, room) => ("cx" in p ? Math.sqrt((p.r + room) ** 2 - dx * dx) : p.r + Math.sqrt(room * room - dx * dx)); // NaN: clear of it
  const thingThing = (q, p) => {
    const k = "cx" in q ? Math.sqrt((q.r + p.r + 1.5) ** 2 - (q.cx - p.cx) ** 2) : q.x1 + 4 > p.x0 && p.x1 + 4 > q.x0 ? q.r + p.r + 3 : NaN;
    return k > 0 ? [p.d - k, p.d + k] : null;
  };
  const nameThing = (n, p) => { const k = reach(p, across(p, n.x0, n.x1), OTHER); return k > 0 ? [p.d - n.d1 - k, p.d - n.d0 + k] : null; };
  const thingName = (q, m) => { const k = reach(q, across(q, m.x0, m.x1), OTHER); return k > 0 ? [m.d0 - k, m.d1 + k] : null; };
  const nameName = (n, m) => (n.x1 + BESIDE > m.x0 && m.x1 + BESIDE > n.x0 ? [m.d0 - 3 - n.d1, m.d1 + 3 - n.d0] : null);
  for (const t of things) {
    const q = "cx" in t ? { ...t, x0: t.cx - t.r, x1: t.cx + t.r } : t;
    const mid = (q.x0 + q.x1) / 2;
    const ways = [];
    for (const { lines, w } of wraps(t.name, measure, 4)) {
      const h = lines.length * lineH, more = 3 * (lines.length - 1);
      const add = (x0, d0, cost, anchor = "middle") => { if (x0 >= EDGE && x0 + w <= W - EDGE) ways.push({ lines, anchor, x0, x1: x0 + w, d0, d1: d0 + h, cost }); };
      if ("cx" in q && Math.hypot(w / 2, h / 2) <= q.r) add(mid - w / 2, -h / 2, -1000);
      if (lines.length > 3) continue;
      add(q.x1 + OWN, -h / 2, more, "start");
      add(q.x0 - OWN - w, -h / 2, more, "end");
      add(Math.max(EDGE, Math.min(W - EDGE - w, mid - w / 2)), q.r + OWN - 1, more);
    }
    if (!ways.length) { // a name wider than the chart on three lines: still shown, past its thing
      const { lines, w } = wraps(t.name, measure, 4).at(-1);
      ways.push({ lines, anchor: "start", x0: EDGE, x1: EDGE + w, d0: q.r + OWN - 1, d1: q.r + OWN - 1 + lines.length * lineH, cost: 0 });
    }
    const own = [...solids.map((p) => thingThing(q, p)), ...names.map((m) => thingName(q, m))];
    let best = null;
    for (const n of ways) {
      let d = Math.max(q.r, -n.d0); // the nearest place every stretch leaves free
      const taken = [...own, ...solids.map((p) => nameThing(n, p)), ...names.map((m) => nameName(n, m))].filter(Boolean).sort((a, b) => a[0] - b[0]);
      for (const [from, to] of taken) if (d > from && d < to) d = to;
      const cost = d + Math.max(q.r, n.d1) + n.cost;
      if (!best || cost < best.cost) best = { cost, d, n };
    }
    const { d, n } = best;
    const name = { lines: n.lines, anchor: n.anchor, x0: n.x0, x1: n.x1, d0: n.d0 + d, d1: n.d1 + d };
    solids.push({ ...q, d });
    names.push(name);
    out.set(t.id, { d, name, end: d + Math.max(q.r, n.d1) });
  }
  return out;
}

/** One page of a list (round 12, Eric 11/24 21:23: pages instead of "Show all"): the page clamped into range, its rows,
 *  how many pages, and the 1-based numbers of its first and last row (0 and 0 when the list is empty). */
export function pageOf(list, page, per) {
  const pages = Math.max(1, Math.ceil(list.length / per));
  const k = Math.max(0, Math.min(pages - 1, page | 0));
  const rows = list.slice(k * per, (k + 1) * per);
  return { rows, page: k, pages, from: rows.length ? k * per + 1 : 0, to: k * per + rows.length, total: list.length };
}

/** A diverging bar's length in % of its half: the most votes either way fill 85%, and one vote is never under 4%. */
export function halfBar(n, most) {
  return n > 0 ? Math.max(4, Math.round((n / Math.max(1, most)) * 85 * 10) / 10) : 0;
}
