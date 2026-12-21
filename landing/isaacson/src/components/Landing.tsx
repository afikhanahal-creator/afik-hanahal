"use client";
import { LangProvider, useT, type Lang } from "@/lib/i18n";
import Break from "./Break";
import Building from "./Building";
import Marquee from "./Marquee";
import Contact from "./Contact";
import Family from "./Family";
import Faq from "./Faq";
import Footer from "./Footer";
import Header from "./Header";
import Hero from "./Hero";
import Location from "./Location";
import Shell from "./Shell";
import Talk from "./Talk";
import Value from "./Value";

export default function Landing({ lang }: { lang: Lang }) {
  return (
    <LangProvider value={lang}>
      <Shell>
        <Header />
        <main id="main" tabIndex={-1} className="outline-none!">
          <Hero />
          <Marquee />
          <Building />
          <Vision />
          <Value />
          <Location />
          <Family />
          <Talk />
          <Faq />
          <Contact />
        </main>
        <Footer />
      </Shell>
    </LangProvider>
  );
}


/** The architects' rendering on the whole screen: it grows out of a frame and comes into colour as it arrives. */
function Vision() {
  const t = useT();
  return <Break src="/media/render.webp" pos="30% 50%" alt={t("הדמיית המרכז הרפואי המבוקש, מגדל זכוכית בצומת", "Rendering of the requested medical center, a glass tower at the junction")}
    caption={t("מגדל זכוכית אחד, בפינה שכולם מכירים", "One glass tower, on a corner everyone knows")} label={t("הדמיית האדריכלים, להמחשה בלבד", "The architects' rendering, for illustration only")} />;
}
