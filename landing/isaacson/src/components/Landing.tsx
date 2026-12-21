"use client";
import { LangProvider, type Lang } from "@/lib/i18n";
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

