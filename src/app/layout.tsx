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

export const metadata: Metadata = {
  description: DESCRIPTION,
  openGraph: {
    description: DESCRIPTION,
    images: [
      {
        alt: "Weave Logo",
        height: 630,
        type: "image/png",
        url: "https://weave-chi.vercel.app/link-preview.png",
        width: 1200
      }
    ],
    locale: "en-US",
    title: "Weave",
    type: "website",
    url: "https://weave-chi.vercel.app"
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
