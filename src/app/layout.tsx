import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { Inter, Newsreader } from "next/font/google";
import AccountSync from "../features/account/AccountSync";
import AgeGate from "../features/account/AgeGate";
import ProgressSync from "../features/progress/ProgressSync";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, SITE_URL } from "../lib/seo/site";
import "../styles/globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
// Editorial serif for the homepage headline.
const serif = Newsreader({ subsets: ["latin"], variable: "--font-serif-loaded" });

// Search and link-preview details shared by every page; each page adds its own title and description.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME}: ${SITE_TAGLINE}`, template: `%s · ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: `${SITE_NAME}: ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    locale: "en_US",
    images: [{ url: "/images/og.png", width: 1200, height: 630, alt: "Scholarly: where students become scholars" }],
  },
  twitter: { card: "summary_large_image", title: `${SITE_NAME}: ${SITE_TAGLINE}`, description: SITE_DESCRIPTION, images: ["/images/og.png"] },
  icons: { icon: "/images/favi/favicon.ico", apple: "/images/favi/apple-touch-icon.png" },
  manifest: "/images/favi/site.webmanifest",
};

// Tells phones the page colour so the browser bar matches.
export const viewport: Viewport = { themeColor: "#f7f7f8" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection(); // dynamic rendering so the per-request CSP nonce applies
  return (
    <html lang="en" className={`${inter.variable} ${serif.variable}`}>
      <body>
        {children}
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
