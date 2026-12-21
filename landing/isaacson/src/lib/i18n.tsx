"use client";
import { createContext, useContext } from "react";

export type Lang = "he" | "en";
/** Every visible string is a [Hebrew, English] pair. */
export type Txt = readonly [string, string];
const Ctx = createContext<Lang>("he");
export const LangProvider = Ctx.Provider;
export const useLang = () => useContext(Ctx);
export function useT() {
  const i = useContext(Ctx) === "he" ? 0 : 1;
  return (he: string | Txt, en?: string) => (typeof he === "string" ? (i ? en! : he) : he[i]);
}
