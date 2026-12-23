import { Metadata } from "next";
import { Inter, JetBrains_Mono, Manrope } from "next/font/google";
import "./globals.css";
import "./legal.css";
import Nav from "./components/Nav";
import Footer from "./components/Footer";
import ScrollRail from "./components/ScrollRail";
import { screenshots } from "../lib/screenshots";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

// Manrope 800 mirrors the Homenavi app sidebar brand treatment.
const brand = Manrope({
  subsets: ["latin"],
  weight: "800",
  variable: "--font-brand",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.homenavi.org"),
  applicationName: "Homenavi",
  category: "Smart home software",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/icons/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    shortcut: ["/favicon.ico"],
  },
  title: {
    default: "Homenavi — Your smart home, on your terms",
    template: "%s | Homenavi",
  },
  description:
    "Homenavi is an open, self-hostable smart-home platform with realtime device control, dashboards, automation workflows, and an integration marketplace.",
  keywords: ["smart home", "self-hosted", "home automation", "MQTT", "HDP", "MCP", "dashboards", "integrations"],
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
  openGraph: {
    title: "Homenavi — Your smart home, on your terms",
    description:
      "Open source smart-home platform with a microservice core, MQTT/HDP realtime plane, and integration-first extensibility.",
    url: "https://www.homenavi.org",
    siteName: "Homenavi",
    images: [{ url: screenshots.dashboard, width: 2880, height: 1800 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Homenavi — Your smart home, on your terms",
    description:
      "Realtime device control, dashboards, automation, and an integration marketplace in one self-hostable platform.",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${mono.variable} ${brand.variable}`}>
      <body>
        <Nav />
        <ScrollRail />
        <main id="main" className="container">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
