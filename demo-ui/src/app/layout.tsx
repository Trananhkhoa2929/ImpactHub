import { Suspense } from "react";
import type { Metadata } from "next";
import { DM_Sans, Plus_Jakarta_Sans } from "next/font/google";
import { Providers } from "@/components/ui/Providers";
import Shell from "@/rebuild/Shell";
import { Loading } from "@/rebuild/primitives";
import "../rebuild/design.css";
import "../rebuild/layouts.css";
import "../rebuild/playful.css";
import "../rebuild/landing-refresh.css";
import "../rebuild/forum.css";
const headingFont = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext", "vietnamese"],
  variable: "--font-heading",
  display: "swap",
});
const bodyFont = DM_Sans({
  subsets: ["latin", "latin-ext"],
  variable: "--font-body",
  display: "swap",
  adjustFontFallback: false,
});
export const metadata: Metadata = {
  title: { default: "ImpactHub - Give with purpose", template: "%s | ImpactHub" },
  description: "Discover meaningful community campaigns and make a difference, one contribution at a time.",
};
export default function RootLayout({ children, modal }: { children: React.ReactNode; modal: React.ReactNode }) {
  return (
    <html lang="en" className={`${headingFont.variable} ${bodyFont.variable}`}>
      <body>
        <Providers>
          <Suspense fallback={<Loading />}>
            <Shell overlay={modal}>{children}</Shell>
          </Suspense>
        </Providers>
      </body>
    </html>
  );
}
