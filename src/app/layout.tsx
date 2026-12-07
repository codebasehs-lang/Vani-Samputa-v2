import { BottomTabBar } from "@/components/BottomTabBar";
import { FirstVisitSplash } from "@/components/FirstVisitSplash";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { Providers } from "@/components/Providers";
import { UserShell } from "@/components/UserShell";
import { AudioEngine } from "@/components/player/AudioEngine";
import { FullScreenPlayer } from "@/components/player/FullScreenPlayer";
import { MiniPlayer } from "@/components/player/MiniPlayer";
import { VideoStage } from "@/components/player/VideoStage";
import { pwaLaunchScript } from "@/lib/pwaSplash";
import type { Metadata, Viewport } from "next";
import { Crimson_Text, Inter, Noto_Serif_Devanagari } from "next/font/google";
import "react-day-picker/style.css";
import "./globals.css";

// Run during HTML parsing, not hydration, to cover the first installed-app paint.
const pwaLaunchStyles = `
html[data-pwa-launch], html[data-pwa-launch] body { background: #101327 !important; overflow: hidden; }
html[data-pwa-launch] body > :not(.pwa-splash) { visibility: hidden; }
html[data-pwa-launch] .pwa-splash-boot {
  display: flex; position: fixed; inset: 0; z-index: 110;
  width: 100%; height: 100%; background-color: #101327; visibility: visible;
}`;

// Mirrors ThemeToggle's resolveInitialTheme before first paint, so dark-mode
// users don't flash (or download) light-only assets such as page murals.
const themeBootScript = `try{var t=localStorage.getItem("vs-theme");if(t!=="dark"&&t!=="light")t="light";document.documentElement.setAttribute("data-theme",t)}catch(e){}`;

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const crimson = Crimson_Text({
  variable: "--font-crimson",
  subsets: ["latin"],
  weight: ["400", "600"],
  style: ["normal", "italic"],
});
const devanagari = Noto_Serif_Devanagari({
  variable: "--font-noto-devanagari",
  subsets: ["devanagari"],
  weight: ["400", "600"],
});

export const metadata: Metadata = {
  title: {
    default: "Vāṇī Saṃpuṭa",
    template: "%s — Vāṇī Saṃpuṭa",
  },
  description:
    "Spiritual lectures by HH Haladhara Svāmī Mahārāja — audio, video & transcriptions in Odia, Hindi, English and Sanskrit.",
  metadataBase: new URL(process.env.AUTH_URL ?? "http://localhost:3000"),
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "VāṇīSaṃ",
  },
  icons: {
    icon: [
      { url: "/branding/app-icons/icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/branding/app-icons/icon-512.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [
      { url: "/branding/app-icons/apple-touch-icon-152.png", sizes: "152x152", type: "image/png" },
      { url: "/branding/app-icons/apple-touch-icon-167.png", sizes: "167x167", type: "image/png" },
      { url: "/branding/app-icons/apple-touch-icon-180.png", sizes: "180x180", type: "image/png" },
    ],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(display-mode: standalone)", color: "#101327" },
    { color: "#FFF8F0" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: pwaLaunchStyles }} />
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
        <script dangerouslySetInnerHTML={{ __html: pwaLaunchScript }} />
      </head>
      <body className={`${inter.variable} ${crimson.variable} ${devanagari.variable} min-h-full flex flex-col bg-[var(--background)] text-[var(--foreground)]`}>
        <FirstVisitSplash />
        <Providers>
          <Header />
          {/* pb-36 = tab bar (64px) + floating mini-player dock (~76px) on mobile; md:pb-24 = dock only */}
          <main className="app-main-bg flex-1 pb-36 md:pb-24">
            <UserShell>{children}</UserShell>
          </main>
          <Footer />
          <BottomTabBar />
          <AudioEngine />
          <MiniPlayer />
          <FullScreenPlayer />
          <VideoStage />
        </Providers>
      </body>
    </html>
  );
}
