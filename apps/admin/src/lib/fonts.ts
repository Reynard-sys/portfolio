import { Bricolage_Grotesque, Dela_Gothic_One, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";

const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap", preload: false });
const dela = Dela_Gothic_One({ subsets: ["latin"], weight: ["400"], variable: "--font-dela", display: "swap", preload: false });

export const appFonts = `${bricolage.variable} ${jakarta.variable}`;
export const previewFonts = `${appFonts} ${jetbrains.variable} ${dela.variable}`;
