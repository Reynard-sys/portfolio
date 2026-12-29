import { Bricolage_Grotesque, Dela_Gothic_One, JetBrains_Mono, Newsreader, Oswald, Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import localFont from "next/font/local";

const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap", preload: false });
const dela = Dela_Gothic_One({ subsets: ["latin"], weight: ["400"], variable: "--font-dela", display: "swap", preload: false });
const treasuremap = localFont({ src: "../../../../src/app/fonts/Treasuremap.ttf", weight: "100 900", style: "normal", variable: "--font-treasuremap", display: "swap", preload: false });
const newsreader = Newsreader({ subsets: ["latin"], weight: ["400", "500", "600", "700"], style: ["normal", "italic"], variable: "--font-newsreader", display: "swap", preload: false });
const oswald = Oswald({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-oswald", display: "swap", preload: false });
const playfair = Playfair_Display({ subsets: ["latin"], weight: ["700", "800", "900"], variable: "--font-playfair", display: "swap", preload: false });

export const appFonts = `${bricolage.variable} ${jakarta.variable}`;
export const previewFonts = `${appFonts} ${jetbrains.variable} ${dela.variable} ${treasuremap.variable} ${newsreader.variable} ${oswald.variable} ${playfair.variable}`;
