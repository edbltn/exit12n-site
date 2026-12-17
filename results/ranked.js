// The results page's "Proposals by votes", as rows: the one place that says what a row holds and how it reads, so the
// ranking at /results/ (a page at a time) and the full list at /results/full-list/ (all at once) cannot drift apart.
// No DOM here, so `node --test full-list.test.mjs` can check it.
import { rank, where } from "./charts/model.js";
import { esc, mapLink } from "./live.js";
import { sectionOf } from "./filters.js";
import { voteWords } from "./offers.js";
import { halfBar } from "./views.js?v=20261213b";

/** Every proposal in the ranking's order: [{ no, id, name, times, place, for, against }], `no` from 1.
 *  `times` is how many were proposed in this one place (shown once, "×3"); `place` is its section and where along the ramp. */
export function rankedRows(groups, data, park) {
  return rank(groups).map((g, i) => {
    const sec = data.sections.find((s) => s.id === sectionOf(g, data.sections));
    return { no: i + 1, id: g.id, name: g.name, times: g.members.length, place: sec.off ? sec.name : `${sec.name}: ${where(g, park)}`, for: g.for, against: g.against };
  });
}

/** The most votes either way in a list: the length of a full bar. */
export const mostVotes = (rows) => Math.max(1, ...rows.map((r) => Math.max(r.for, r.against)));

/** One row of the table, its bars as long as `most` says. */
export function rankedRowHtml(r, most) {
  const bar = (n) => `<i style="width:${halfBar(n, most)}%"></i>`;
  const times = r.times > 1 ? ` <span class="times">×${r.times}</span>` : "";
  return `<tr><td class="rank">${r.no}</td><td><a href="${mapLink(r.id)}" target="_top">${esc(r.name)}</a>${times}<span class="at">${esc(r.place)}</span></td>` +
    `<td class="votes" aria-label="${esc(voteWords(r.for, r.against))}"><div class="bars"><span class="against">${r.against ? `<b>${r.against}</b>${bar(r.against)}` : ""}</span><span class="for">${r.for ? `${bar(r.for)}<b>${r.for}</b>` : ""}</span></div></td></tr>`;
}
