import type { Metadata } from "next";
import { connection } from "next/server";
import { Inter } from "next/font/google";
import "./globals.css";
import "maplibre-gl/dist/maplibre-gl.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "Scholarly",
  description: "Where students become scholars",
  icons: {
    icon: "/images/favi/favicon.ico",
    apple: "/images/favi/apple-touch-icon.png",
  },
  manifest: "/images/favi/site.webmanifest",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection();

  return (
    <html lang="en" className={inter.variable}>
      <head>
        <link rel="icon" href="/images/favi/favicon.ico" />
        <link rel="apple-touch-icon" sizes="180x180" href="/images/favi/apple-touch-icon.png" />
        <link rel="icon" type="image/png" sizes="32x32" href="/images/favi/favicon-32x32.png" />
        <link rel="icon" type="image/png" sizes="16x16" href="/images/favi/favicon-16x16.png" />
      </head>
      <body>{children}</body>
    </html>
  );
}
