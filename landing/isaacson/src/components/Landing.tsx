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
          <Dusk />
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

function Dusk() {
  const t = useT();
  return <Break src="/media/tower-day.webp" dusk="/media/tower-night.webp" pos="50% 55%" label={t("מודל נפחי, להמחשה", "Massing model, for illustration")}
    alt={t("מודל המרכז הרפואי בצומת, מהיום ועד הערב", "The medical center model at the junction, from day to evening")} caption={t("מגדל של רפואה, מהבוקר ועד הלילה", "A tower of medicine, from morning to night")} />;
}
