import type { Lang } from "./i18n";
import { PAGE } from "./data";
export type Lead = { name: string; phone: string; email: string; note: string };

const UTM = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid"];
/** Where the visitor came from, in the shape the Afik Hanahal leads board reads. */
function origin() {
  const u = new URL(location.href), utm: Record<string, string> = {};
  for (const k of UTM) { const v = u.searchParams.get(k); if (v) utm[k] = v.slice(0, 120); }
  const ref = document.referrer && !document.referrer.includes(u.hostname) ? document.referrer.slice(0, 200) : "";
  return { page: (u.pathname + u.hash).slice(0, 160), referrer: ref, utm, device: /Mobi|Android/i.test(navigator.userAgent) ? "mobile" : "desktop" };
}

type Track = { gtag?: (...a: unknown[]) => void; fbq?: (...a: unknown[]) => void };
/** Sends the lead to the site's own endpoint: it lands on the leads board and triggers the usual office notifications. */
export async function submitLead(lead: Lead, lang: Lang) {
  const title = PAGE.title;
  const r = await fetch("/api/contacts", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: lead.name, phone: lead.phone, email: lead.email,
      msg: lead.note ? lead.note.slice(0, 600) : "פנייה מעמוד מרכז רפואי איזקסון",
      propTitle: title, propLocation: "ז׳בוטינסקי פינת דרך רמתיים, הוד השרון", source: PAGE.source, lang, origin: origin(),
    }),
  });
  if (!r.ok) throw new Error(String(r.status));
  const w = window as unknown as Track;
  w.gtag?.("event", "generate_lead", { page_type: "project", page_slug: PAGE.slug });
  w.fbq?.("track", "Lead", { content_name: title });
}
