import type { Metadata } from "next";
import type { Lang } from "@/lib/i18n";
import { asset } from "@/lib/asset";
import { BOOT } from "@/lib/a11y";
import { V } from "@/lib/image-loader";
import { FAQ } from "@/lib/faq";
import { FACTS } from "@/lib/data";

const SITE = "https://www.afikhanahal.co.il";
const url = (l: Lang) => SITE + asset(l === "he" ? "/" : "/en/");

export function metadataFor(lang: Lang): Metadata {
  const he = lang === "he";
  const title = he ? "מרכז רפואי איזקסון, הוד השרון | ז׳בוטינסקי פינת דרך רמתיים" : "Isaacson Medical Center, Hod HaSharon | Jabotinsky and Derech Ramatayim";
  const description = he
    ? "מרכז רפואי מתוכנן בן 20 קומות ו־24,000 מ״ר בהוד השרון, בצומת ז׳בוטינסקי ודרך רמתיים ליד קניון עזריאלי (מרגלית): המיקום, הנגישות, התכנון ומשפחת איזקסון."
    : "A planned 20-floor, 24,000 sqm medical center in Hod HaSharon, at Jabotinsky and Derech Ramatayim by the Azrieli (Margalit) mall: location, access, the plan, the Isaacson family.";
  // what a shared link shows under the picture (WhatsApp cuts long lines)
  const share = {
    title: he ? "מרכז רפואי איזקסון, הוד השרון" : "Isaacson Medical Center, Hod HaSharon",
    description: he ? "מרכז רפואי מבוקש בצומת ז׳בוטינסקי ודרך רמתיים: ההדמיה, המודל, המיקום וסיפור המקום." : "A requested medical center at Jabotinsky and Derech Ramatayim: the rendering, the model, the location and the story of the place.",
  };
  const image = SITE + asset(`/media/share2-${lang}.jpg`);
  return {
    title, description,
    alternates: { canonical: url(lang), languages: { he: url("he"), en: url("en"), "x-default": url("he") } },
    openGraph: { ...share, url: url(lang), siteName: he ? "אפיק הנחל" : "Afik Hanahal", locale: he ? "he_IL" : "en_US", type: "website", images: [{ url: image, width: 1200, height: 630, type: "image/jpeg", alt: share.title }] },
    twitter: { card: "summary_large_image", ...share, images: [image] },
    icons: [{ url: SITE + "/favicon.svg", type: "image/svg+xml" }, { url: SITE + "/favicon.ico", sizes: "48x48" }],
  };
}

/**
 * Every load opens on the first screen: the browser doesn't go back to the old place, and a section left in the address by the menu (#types) is dropped.
 * A reader who already started moving is never pulled back. After the load the browser's own Back / Forward between sections works as usual.
 */
const TOP = `(function(){var h=history,w=window,moved=0,m=function(){moved=1},ev=['touchstart','wheel','keydown','pointerdown'];
try{h.scrollRestoration='manual';if(location.hash)h.replaceState(h.state,'',location.pathname+location.search)}catch(e){}
function top(){if(!moved&&w.scrollY>0)w.scrollTo(0,0)}
ev.forEach(function(e){w.addEventListener(e,m,{passive:true,capture:true})});
document.addEventListener('DOMContentLoaded',top);
w.addEventListener('load',function(){top();requestAnimationFrame(top);setTimeout(function(){top();ev.forEach(function(e){w.removeEventListener(e,m,{capture:true})});try{h.scrollRestoration='auto'}catch(e){}},400)});
w.addEventListener('pagehide',function(){try{h.scrollRestoration='manual'}catch(e){}});
w.addEventListener('pageshow',function(e){if(e.persisted)try{h.scrollRestoration='auto'}catch(x){}})})()`;

/** Same Analytics and Meta Pixel ids as the rest of the site; they only run on the live domain, and load on the reader's first scroll or touch, or 5 s after the page is up, when the browser is idle (clicks made before that wait in the queue): they never compete with the first screen. */
const TRACKING = `if(/(^|\\.)afikhanahal\\.co\\.il$/.test(location.hostname)){var later=function(fn){var done=0,ev=['scroll','pointerdown','keydown','touchstart'],run=function(){if(done)return;done=1;ev.forEach(function(e){removeEventListener(e,run,true)});(window.requestIdleCallback||setTimeout)(fn,{timeout:1500})};window.addEventListener('load',function(){ev.forEach(function(e){addEventListener(e,run,{capture:true,passive:true,once:true})});setTimeout(run,5000)})};
later(function(){var s=document.createElement('script');s.async=1;s.src='https://www.googletagmanager.com/gtag/js?id=G-X1S3XX7TRV';document.head.appendChild(s)});window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};gtag('js',new Date());gtag('config','G-X1S3XX7TRV');
later(function(){setTimeout(function(){!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','1341264237748951');fbq('init','1311196023271539');fbq('track','PageView')},400)});
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href^="tel:"]');if(a){gtag('event','phone_click',{page_type:'project',page_slug:'isaacson'});if(window.fbq)fbq('track','Contact',{method:'phone'})}})}`;

/** What the page is about, for search engines. Facts from the page only. */
function graph(lang: Lang) {
  const he = lang === "he", m = metadataFor(lang), name = he ? "מרכז רפואי איזקסון, הוד השרון" : "Isaacson Medical Center, Hod HaSharon", org = { "@id": SITE + "/#org" };
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebPage", "@id": url(lang) + "#page", url: url(lang), name: m.title, description: m.description, inLanguage: lang, publisher: org, about: { "@id": url("he") + "#project" }, primaryImageOfPage: { "@type": "ImageObject", url: SITE + asset(`/media/share2-${lang}.jpg`), width: 1200, height: 630 } },
      { "@type": "Place", "@id": url("he") + "#project", name, url: url(lang), image: [SITE + asset(`/media/share2-${lang}.jpg`), SITE + asset("/media/tower-day.webp")], description: m.description,
        address: { "@type": "PostalAddress", streetAddress: he ? "ז׳בוטינסקי פינת דרך רמתיים" : "Jabotinsky St. at Derech Ramatayim", addressLocality: he ? "הוד השרון" : "Hod HaSharon", addressCountry: "IL" },
        geo: { "@type": "GeoCoordinates", latitude: 32.1431, longitude: 34.8941 }, additionalProperty: FACTS.map((f) => ({ "@type": "PropertyValue", name: f.t[he ? 0 : 1], value: f.n })) },
      { "@type": "FAQPage", "@id": url(lang) + "#faq", mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q[he ? 0 : 1], acceptedAnswer: { "@type": "Answer", text: f.a[he ? 0 : 1] } })) },
      { "@type": "VideoObject", name: he ? "ישראל בן יהודה במגרש החניה של איזקסון" : "Israel Ben-Yehuda at the Isaacson car park", description: he ? "ישראל בן יהודה, מייסד אפיק הנחל, על המגרש ועל מרכז רפואי בהוד השרון." : "Israel Ben-Yehuda, founder of Afik Hanahal, on the plot and a medical center for Hod HaSharon.", thumbnailUrl: SITE + asset("/media/talk-poster.webp"), contentUrl: SITE + asset("/media/talk.mp4"), uploadDate: "2026-12-21", duration: "PT1M36S", inLanguage: "he" },
      { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: he ? "אפיק הנחל" : "Afik Hanahal", item: SITE + (he ? "/" : "/en/") }, { "@type": "ListItem", position: 2, name, item: url(lang) }] },
    ],
  };
}

export default function Document({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return (
    <html lang={lang} dir={lang === "he" ? "rtl" : "ltr"} data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: TOP }} />
        <script dangerouslySetInnerHTML={{ __html: BOOT }} />
        <link rel="preload" as="font" type="font/woff2" href={asset("/fonts/narkiss-asaf-700.woff2")} crossOrigin="" />
        <link rel="preload" as="font" type="font/woff2" href={asset("/fonts/narkiss-asaf-400.woff2")} crossOrigin="" />
        <link rel="preload" as="image" type="image/avif" media="(max-width: 767px)" href={asset("/media/hero-view-p.avif") + "?v=" + V} fetchPriority="high" />
        <link rel="preload" as="image" type="image/avif" media="(min-width: 768px)" href={asset("/media/hero-view-w.avif") + "?v=" + V} fetchPriority="high" />
      </head>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(graph(lang)) }} />
        <script dangerouslySetInnerHTML={{ __html: TRACKING }} />
        {children}
      </body>
    </html>
  );
}
