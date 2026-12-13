import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { GameStateProvider } from "@/components/GameState";
import { Nav } from "@/components/Nav";
import { RegisterSW } from "@/components/RegisterSW";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "GS Duel",
  description: "A two-player duel on single-solution Genius Square puzzles",
  appleWebApp: { capable: true, title: "GS Duel", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0f1729",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={geistSans.variable}>
      <body>
        <GameStateProvider>{children}</GameStateProvider>
        <Nav />
        <RegisterSW />
      </body>
    </html>
  );
}
