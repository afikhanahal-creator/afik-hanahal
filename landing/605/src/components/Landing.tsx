"use client";
import { LangProvider, useT, type Lang } from "@/lib/i18n";
import Break from "./Break";
import Faq from "./Faq";
import Contact from "./Contact";
import Footer from "./Footer";
import Gallery from "./Gallery";
import Header from "./Header";
import Location from "./Location";
import Marquee from "./Marquee";
import Shell from "./Shell";
import Stage from "./Stage";
import Types from "./Types";
import Units from "./Units";
import { CircleLink } from "./ui";

export default function Landing({ lang }: { lang: Lang }) {
  return <LangProvider value={lang}><Sections /></LangProvider>;
}

function Sections() {
  const t = useT();
  return (
    <Shell>
      <Header />
      <main id="main" tabIndex={-1} className="outline-none!">
        <Stage />
        <Marquee />
        <section data-theme-zone="light" className="grid grid-cols-1 gap-12 px-6 pb-1 md:grid-cols-[1fr_auto] md:items-center md:px-16 md:py-[clamp(8rem,12.5vw,15rem)]">
          <p data-fill className="max-w-[28ch] text-pretty max-md:hidden text-[clamp(1.7rem,3.4vw,3.4rem)] leading-[1.28]">{t("שכונת מגורים חדשה מתוכננת מצפון לנתניה ומדרום לחבצלת השרון. במגרש\u00a0605 יש דירות 3, 4 ו־5 חדרים, דירות\u00a0גן ופנטהאוזים.", "A new neighborhood is planned north of Netanya and south of Havatzelet HaSharon. Plot\u00a0605 has 3, 4 and 5 room apartments, garden apartments and penthouses.").split(/(\S+\u00a0\S+)/).map((x, i) => (i % 2 ? <span key={i} className="whitespace-nowrap">{x}</span> : x))}</p>
          <CircleLink href="#types">{t("דירות ועלויות", "Apartments and costs")}</CircleLink>
        </section>
        <Break tall src="/media/hood-south.webp" pos="50% 0%" alt={t("הדמיה של השכונה המתוכננת, הים ברקע", "Rendering of the planned neighborhood with the sea behind it")} caption={t("השכונה המתוכננת סביב מגרש 605", "The neighborhood planned around Plot 605")} />
        <Location />
        <Break src="/media/facade-north.webp" dusk="/media/dusk-north.webp" pos="50% 45%" alt={t("הדמיה של בנייני מגרש 605 מצפון, ביום ובשקיעה", "Rendering of the Plot 605 buildings from the north, by day and at sunset")} caption={t("החזית הצפונית, מיום לערב", "The north facade, from day to evening")} />
        <Types />
        <Break src="/media/facade-west.webp" dusk="/media/dusk-west.webp" pos="72% 50%" alt={t("הדמיה של בנייני מגרש 605 ממערב, ביום ובשקיעה", "Rendering of the Plot 605 buildings from the west, by day and at sunset")} caption={t("החזית המערבית בשעת שקיעה", "The west facade at sunset")} />
        <Units />
        <Gallery />
        <Faq />
        <Contact />
      </main>
      <Footer />
    </Shell>
  );
}
