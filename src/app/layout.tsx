import type { Metadata } from "next";
import { IBM_Plex_Mono, Inter, Source_Serif_4, Space_Grotesk } from "next/font/google";
import { HomeThemeSwitcher } from "@/components/home/HomeThemeSwitcher";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { SITE_DESCRIPTION, SITE_URL } from "@/lib/config/site";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const spaceGrotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-space-grotesk", display: "swap" });
const sourceSerif = Source_Serif_4({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-serif",
  display: "swap",
});
const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: SITE_URL,
  title: { default: "Resume Buddy by SkillBridge", template: "%s | Resume Buddy" },
  description: SITE_DESCRIPTION,
  openGraph: { type: "website", siteName: "Resume Buddy by SkillBridge", description: SITE_DESCRIPTION },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${spaceGrotesk.variable} ${inter.variable} ${sourceSerif.variable} ${ibmPlexMono.variable}`}
    >
      <head><script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} /></head>
      <body className="min-h-screen bg-canvas font-sans text-ink antialiased selection:bg-primary selection:text-primary-ink print:bg-white print:text-black">
        <ThemeProvider>
          {children}
          <HomeThemeSwitcher />
        </ThemeProvider>
      </body>
    </html>
  );
}
