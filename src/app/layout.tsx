import type { Metadata } from "next";
import { connection } from "next/server";
import { Inter, Newsreader } from "next/font/google";
import AccountSync from "../features/account/AccountSync";
import AgeGate from "../features/account/AgeGate";
import ProgressSync from "../features/progress/ProgressSync";
import RotationFix from "../ui/RotationFix";
import "../styles/globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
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
    <html lang="en" className={`${inter.variable} ${serif.variable}`}>
      <body>
        {children}
        {/* Gives the page its new width when an iPad is turned */}
        <RotationFix />
        {/* Asks a signed-in account for its age if it hasn't answered */}
        <AgeGate />
        {/* Saves a signed-in student's interests and profile draft to their account */}
        <AccountSync />
        {/* Keeps each student's progress (the deciphering homepage) with their account */}
        <ProgressSync />
      </body>
    </html>
  );
}
