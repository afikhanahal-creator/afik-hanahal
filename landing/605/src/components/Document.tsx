import type { Metadata } from "next";
import { IBM_Plex_Sans_Hebrew } from "next/font/google";
import type { Lang } from "@/lib/i18n";
import { asset } from "@/lib/asset";
import { BOOT } from "@/lib/a11y";
import { V } from "@/lib/image-loader";
import { FAQ } from "@/lib/faq";

const font = IBM_Plex_Sans_Hebrew({ weight: "400", subsets: ["hebrew", "latin"], variable: "--font-plex" });
// the bold is used only in the cost tables, so it loads when one of them is opened
const bold = IBM_Plex_Sans_Hebrew({ weight: "600", subsets: ["hebrew", "latin"], variable: "--font-plex-bold", preload: false });
const SITE = "https://www.afikhanahal.co.il";
const url = (l: Lang) => SITE + asset(l === "he" ? "/" : "/en/");

export function metadataFor(lang: Lang): Metadata {
  const he = lang === "he";
  const title = he ? "דירות חדשות בצפון נתניה | מגרש 605, חבצלת השרון" : "New Homes in North Netanya | Plot 605, Havatzelet HaSharon";
  const description = he
    ? "132 דירות חדשות בשכונת חבצלת בצפון נתניה (תמ״ל 1071), ליד הים: 3 עד 5 חדרים, דירות גן ופנטהאוזים. אומדן עלויות, תוכניות ובחירת דירה בתלת־ממד."
    : "132 new homes in the Havatzelet neighborhood, north Netanya (TAMAL 1071), near the sea: 3 to 5 rooms, garden apartments, penthouses. Costs, plans, 3D picker.";
  return {
    title, description,
    alternates: { canonical: url(lang), languages: { he: url("he"), en: url("en"), "x-default": url("he") } },
    openGraph: { title, description, url: url(lang), siteName: he ? "אפיק הנחל" : "Afik Hanahal", locale: he ? "he_IL" : "en_US", type: "website", images: [{ url: SITE + asset("/media/og.jpg"), width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [SITE + asset("/media/og.jpg")] },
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
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href^="tel:"]');if(a){gtag('event','phone_click',{page_type:'project',page_slug:'605'});if(window.fbq)fbq('track','Contact',{method:'phone'})}})}`;

/** What the page is about, for search engines. Facts from the page only. */
function graph(lang: Lang) {
  const he = lang === "he", m = metadataFor(lang), name = he ? "מגרש 605, חבצלת השרון" : "Plot 605, Havatzelet HaSharon", org = { "@id": SITE + "/#org" };
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebPage", "@id": url(lang) + "#page", url: url(lang), name: m.title, description: m.description, inLanguage: lang, publisher: org, about: { "@id": url("he") + "#project" }, primaryImageOfPage: { "@type": "ImageObject", url: SITE + asset("/media/og.jpg"), width: 1200, height: 630 } },
      { "@type": "ApartmentComplex", "@id": url("he") + "#project", name, url: url(lang), image: [SITE + asset("/media/og.jpg"), SITE + asset("/media/facade-west.webp")], numberOfAccommodationUnits: 132, description: m.description, address: { "@type": "PostalAddress", addressLocality: he ? "נתניה" : "Netanya", addressRegion: he ? "צפון נתניה, מתחם חבצלת (תמ״ל 1071)" : "North Netanya, Havatzelet compound (TAMAL 1071)", addressCountry: "IL" }, containedInPlace: { "@type": "Place", name: he ? "מתחם חבצלת, צפון נתניה" : "Havatzelet compound, north Netanya" } },
      { "@type": "FAQPage", "@id": url(lang) + "#faq", mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q[he ? 0 : 1], acceptedAnswer: { "@type": "Answer", text: f.a[he ? 0 : 1] } })) },
      { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: he ? "אפיק הנחל" : "Afik Hanahal", item: SITE + (he ? "/" : "/en/") }, { "@type": "ListItem", position: 2, name, item: url(lang) }] },
    ],
  };
}

export default function Document({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return (
    <html lang={lang} dir={lang === "he" ? "rtl" : "ltr"} data-theme="dark" suppressHydrationWarning className={`${font.variable} ${bold.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: TOP }} />
        <script dangerouslySetInnerHTML={{ __html: BOOT }} />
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
