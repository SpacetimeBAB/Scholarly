import type { Metadata } from "next";
import { connection } from "next/server";
import { Inter, Caveat, Newsreader } from "next/font/google";
import "../styles/globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
// Handwriting face for the scribble-paper look from the sketches.
const hand = Caveat({ subsets: ["latin"], variable: "--font-hand-loaded" });

// Editorial serif for the homepage headline.
const serif = Newsreader({ subsets: ["latin"], variable: "--font-serif-loaded" });

export const metadata: Metadata = {
  title: "Scholarly",
  description: "Where students become scholars",
  icons: { icon: "/images/favi/favicon.ico", apple: "/images/favi/apple-touch-icon.png" },
  manifest: "/images/favi/site.webmanifest",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection(); // dynamic rendering so the per-request CSP nonce applies
  return (
    <html lang="en" className={`${inter.variable} ${hand.variable} ${serif.variable}`}>
      <body>{children}</body>
    </html>
  );
}
