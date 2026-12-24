import type { Metadata } from "next";
import { Cinzel, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const cinzel = Cinzel({
  variable: "--font-cinzel",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Wraeclast Forge — Path of Exile 2 Crafting Simulator & Guide",
  description:
    "Interactive Path of Exile 2 (1.0 Conquerors of Wraeclast) crafting simulator with tiered orbs, Omens, Essences, Abyssal Desecration, Mod Weight Browser, step-by-step guides, and PoE 2 account / Ctrl+C item import.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${cinzel.variable} ${inter.variable} ${jetbrainsMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full bg-[#09090d] text-[#e6dfd3] font-sans selection:bg-[#c89b54]/30 selection:text-[#f8e7c2]">
        {children}
      </body>
    </html>
  );
}
