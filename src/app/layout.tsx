import { Analytics } from "@vercel/analytics/react";
import type { Metadata } from "next";
import { DM_Sans } from "next/font/google";

import MainNav from "@/components/navbar";
import SplashScreen from "@/components/splash-screen";
import { Toaster } from "@/components/ui/toaster";
import { cn } from "@/utils/cn";

import "./globals.css";
import Providers from "./providers";

const dmSans = DM_Sans({ display: "swap", subsets: ["latin"] });

const DESCRIPTION =
  "Weave is designed to help you save time, whether it's seeing your friends or planning a club meeting, we've got you covered.";

// Link previews (iMessage, Slack, etc.): a short video of the Weave mark drawing itself, the same animation as
// the intro screen. Apps that can't play it show the still image of the finished mark instead.
export const metadata: Metadata = {
  description: DESCRIPTION,
  // Tab icon: the purple mark on a clear background in light mode, and on a white square in dark mode so it
  // stands out on dark tabs. 16px and 32px are drawn separately so each stays sharp. public/favicon.ico (the
  // clear mark) is the fallback for browsers that don't read these.
  icons: {
    // listed by hand: once icons are set here, Next stops adding src/app/apple-icon.png on its own
    apple: [{ sizes: "180x180", type: "image/png", url: "/apple-icon.png" }],
    icon: [
      { media: "(prefers-color-scheme: light)", sizes: "32x32", type: "image/png", url: "/favicon-light-32.png" },
      { media: "(prefers-color-scheme: light)", sizes: "16x16", type: "image/png", url: "/favicon-light-16.png" },
      { media: "(prefers-color-scheme: dark)", sizes: "32x32", type: "image/png", url: "/favicon-dark-32.png" },
      { media: "(prefers-color-scheme: dark)", sizes: "16x16", type: "image/png", url: "/favicon-dark-16.png" }
    ]
  },
  metadataBase: new URL("https://weaveapp.ca"),
  openGraph: {
    description: DESCRIPTION,
    images: [
      {
        alt: "Weave logo",
        height: 1008,
        type: "image/png",
        url: "https://weaveapp.ca/weave-preview.png",
        width: 1512
      }
    ],
    locale: "en-US",
    title: "Weave",
    type: "website",
    url: "/",
    videos: [
      {
        height: 1008,
        type: "video/mp4",
        url: "https://weaveapp.ca/weave-preview.mp4",
        width: 1512
      }
    ]
  },
  title: "Weave"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html className="" lang="en">
      <body className={cn("relative flex items-center justify-center", dmSans.className)} suppressHydrationWarning>
        <SplashScreen />
        <Analytics />
        <Providers>
          <div className="mx-auto flex w-full max-w-[85rem]">
            <MainNav />
            <div className="w-full pt-[3.25rem] md:pt-[3.75rem]">{children}</div>
          </div>
          <Toaster />
        </Providers>
      </body>
    </html>
  );
}
