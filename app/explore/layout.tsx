import type { ReactNode } from "react";
import { Barlow_Condensed } from "next/font/google";
import "./explore.css";

const display = Barlow_Condensed({
  subsets: ["latin"],
  style: "italic",
  weight: "800",
  variable: "--display",
  preload: false,
});

export default function ExploreLayout({ children }: { children: ReactNode }) {
  return <div className={`explore ${display.variable}`}>{children}</div>;
}
