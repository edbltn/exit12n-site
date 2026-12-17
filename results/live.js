// The live proposals, for the pages that show them (results and /proposals/): read from the Exit 12N API every 15
// seconds, kept to the ones that count (has-support.js), with the line that says how fresh they are.
import { hasSupport } from "./has-support.js";

const REFRESH_S = 15;
const API = "https://exit12n-api-shield.eric-72c.workers.dev/api/submissions";
const LOCAL = typeof location !== "undefined" && ["localhost", "127.0.0.1"].includes(location.hostname); // (no location under `node --test`)
const SOURCES = LOCAL ? ["/results/api/submissions", API] : [API];
/** A proposal on the live map, as its share link opens it (Eric, 11/24 21:26: the links resolve to production, wherever
 *  this page is served): the map at exit12n.org/map/, `?p=` the proposal's whole id (82-link-to-a-proposal reads it). */
export const mapLink = (id) => `https://exit12n.org/map/?p=${encodeURIComponent(id)}`;
export const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** Calls `show` with the proposals now and whenever they change; `status` is the element that says how fresh they are. */
export async function watch(show, status) {
  let lastText = "", lastGood = null, refreshing = false; // one fetch at a time, as the charts do
  async function refresh() {
    if (refreshing) return;
    refreshing = true;
    try {
      let text = null, error = null;
      for (const src of SOURCES) {
        try {
          const r = await fetch(src, { cache: "no-store" });
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          text = await r.text();
          break;
        } catch (e) { error = e; }
      }
      if (text === null) throw error;
      const all = JSON.parse(text);
      if (!Array.isArray(all)) throw new Error("not a list");
      lastGood = new Date();
      if (text !== lastText) { lastText = text; show(all.filter(hasSupport)); }
      status.textContent = `Live. Last checked ${lastGood.toLocaleTimeString("en-US")}; checks every ${REFRESH_S} seconds.`;
      status.classList.remove("stale");
    } catch (e) {
      status.textContent = lastGood ? `The live data did not answer just now. Showing what it said at ${lastGood.toLocaleTimeString("en-US")}.` : `The live data is not answering (${e.message}). Trying again every ${REFRESH_S} seconds.`;
      status.classList.add("stale");
    } finally { refreshing = false; }
  }
  await refresh();
  setInterval(refresh, REFRESH_S * 1000);
}
