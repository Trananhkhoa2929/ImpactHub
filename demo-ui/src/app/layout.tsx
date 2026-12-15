import {Suspense} from "react";
import type {Metadata} from "next";
import {GeistSans} from "geist/font/sans";
import {GeistMono} from "geist/font/mono";
import {Providers} from "@/components/ui/Providers";
import ImpactHub from "@/components/ImpactHub";
import {ScreenSkeleton} from "@/components/ui/ScreenSkeleton";
import "./globals.css";
import "./experience.css";
import "./human.css";
export const metadata:Metadata={title:{default:"ImpactHub - Give with purpose",template:"%s | ImpactHub"},description:"Discover meaningful community campaigns and make a difference, one contribution at a time."};
export default function RootLayout({children,modal}:{children:React.ReactNode;modal:React.ReactNode}){
  return <html lang="en" className={GeistSans.variable+" "+GeistMono.variable}><body><Providers><Suspense fallback={<div className="shell page-main"><ScreenSkeleton kind="campaigns"/></div>}><ImpactHub overlay={modal}>{children}</ImpactHub></Suspense></Providers></body></html>
}
