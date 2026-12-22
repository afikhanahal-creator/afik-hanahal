/**
 * The page's start in small steps, so a slow phone answers a finger at once instead of after one long stretch of work.
 * The sections under the first screen are not laid out until then (content-visibility in globals.css): here they join the page one by one,
 * and after them the effects of each component, one per step, with the browser free to draw and to answer in between.
 */
type Job = () => void;
const jobs: Job[] = [];
let started = false, going = false;
const wire = typeof MessageChannel === "undefined" ? null : new MessageChannel();
if (wire) wire.port1.onmessage = step;
const next = () => (wire ? wire.port2.postMessage(0) : setTimeout(step, 0));
function step() {
  // a few small jobs may share a step, never more than about a frame
  const t = performance.now();
  do { try { jobs.shift()?.(); } catch (e) { console.error(e); } } while (jobs.length && performance.now() - t < 6);
  if (jobs.length) next(); else going = false;
}
/** Runs an effect in its turn. Gives back the effect's own clean-up, for useEffect. */
export function later(fn: () => void | (() => void)) {
  let undo: void | (() => void), dead = false;
  if (!started) {
    started = true;
    document.querySelectorAll<HTMLElement>("main > section:not(#top), footer").forEach((s) => jobs.push(() => { s.dataset.in = ""; void s.offsetHeight; }));
  }
  jobs.push(() => { if (!dead) undo = fn(); });
  if (!going) { going = true; next(); }
  return () => { dead = true; undo?.(); };
}
