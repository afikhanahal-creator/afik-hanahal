import type { Viewport } from "next";
import Document, { metadataFor } from "@/components/Document";
import "../../globals.css";

export const metadata = metadataFor("en");
export const viewport: Viewport = { themeColor: "#12251e" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <Document lang="en">{children}</Document>;
}
