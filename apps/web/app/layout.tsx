import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import { THEME_SCRIPT } from "@/components/theme/theme";

import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  // Pages set a short title ("Saved plans"); the tab reads "Saved plans · ChargeWaze".
  title: { default: "ChargeWaze", template: "%s · ChargeWaze" },
  description:
    "Plan EV road trips around chargers that fit your car, and see how your drives and charging really went.",
};

/**
 * Root layout. Light by default; the inline THEME_SCRIPT applies the theme
 * cookie (dark / system) to <html> before first paint, so there's no flash
 * (ADR 0014). It changes <html>'s class after the server render, hence
 * `suppressHydrationWarning` (which only covers <html>'s own attributes).
 */
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full bg-background text-foreground">
        {children}
      </body>
    </html>
  );
}
