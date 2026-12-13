// The list at /proposals/, with no DOM so `node list.test.mjs` can check it: every proposal by itself, by section, in
// order along the ramp, and the same rows as a CSV file. Creators' notes are not in it: the map shows them one at a time.
import { sectionOf } from "../results/filters.js";
import { where } from "../results/charts/model.js";

/** [{ section, rows: [{ id, name, place, from, to, for, against }] }], south to north, off the ramp last; none left empty. */
export function listed(items, sections, park) {
  const rows = items.map((it) => {
    const spot = it.at ? { on: true, s: it.at.s, s1: it.at.s1 } : { on: false };
    return { id: it.id, name: it.name, section: sectionOf(spot, sections), mid: it.at ? (it.at.s + it.at.s1) / 2 : 0,
      place: it.at ? where(spot, park) : "", from: it.at ? Math.round(it.at.s) : null, to: it.at ? Math.round(it.at.s1) : null, for: it.for, against: it.against };
  }).sort((a, b) => a.mid - b.mid || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  return sections.map((section) => ({ section, rows: rows.filter((r) => r.section === section.id) })).filter((x) => x.rows.length);
}

// a name people typed: quoted, and never read as a formula by a spreadsheet
const cell = (v) => { const t = String(v ?? ""); return `"${(/^[=+\-@\t\r]/.test(t) ? `'${t}` : t).replace(/"/g, '""')}"`; };
export function csv(list, link) {
  const head = ["Proposal", "Section", "From (m along the ramp)", "To (m along the ramp)", "Votes for", "Votes against", "On the map"];
  const lines = list.flatMap(({ section, rows }) => rows.map((r) => [cell(r.name), cell(section.name), r.from ?? "", r.to ?? "", r.for, r.against, cell(link(r.id))]));
  return [head.map(cell), ...lines].map((l) => l.join(",")).join("\r\n") + "\r\n";
}
