import { Inter } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { AuthProvider } from "@/components/AuthProvider";
import Header from "@/components/Header";
import BottomNav from "@/components/BottomNav";
import { PageEnter } from "@/components/Motion";
import { Footer } from "@/components/ui";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

const siteUrl = "https://fixmyarea-pk.vercel.app";

export const metadata = {
  metadataBase: new URL(siteUrl),
  title: "FixMyArea — Report Local Issues",
  description:
    "Report potholes, broken streetlights, garbage and water issues in your area. Track community reports, follow progress and help improve your neighbourhood.",
  applicationName: "FixMyArea",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "FixMyArea",
    title: "FixMyArea — Your Street. Your Fix.",
    description:
      "Report local problems, track their progress and help make your neighbourhood better. Every report brings your community closer to a fix.",
    locale: "en_PK",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "FixMyArea — Report local issues and track community fixes.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "FixMyArea — Your Street. Your Fix.",
    description:
      "Report local problems, track their progress and help make your neighbourhood better.",
    images: ["/opengraph-image"],
  },
};

// viewportFit cover so the safe-area insets apply; theme-color matches
// the aurora backdrop around the glass chrome.
export const viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef2f7" },
    { media: "(prefers-color-scheme: dark)", color: "#070b14" },
  ],
};

const themeScript = `
  (function() {
    try {
      var stored = localStorage.getItem('theme');
      var system = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      var theme = stored || system;
      if (theme === 'dark') document.documentElement.classList.add('dark');
    } catch (e) {}
  })();
`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} antialiased`}>
        <Script id="theme-init" strategy="beforeInteractive">
          {themeScript}
        </Script>
        <div className="aurora" aria-hidden="true" />
        <ThemeProvider>
          <AuthProvider>
            <Header />
            <PageEnter>{children}</PageEnter>
            <Footer />
            <BottomNav />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
