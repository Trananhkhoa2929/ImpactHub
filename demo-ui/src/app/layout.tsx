import {Suspense} from "react";
import type {Metadata} from "next";
import {Providers} from "@/components/ui/Providers";
import Shell from "@/rebuild/Shell";
import {Loading} from "@/rebuild/primitives";
import "../rebuild/design.css";
import "../rebuild/layouts.css";
export const metadata:Metadata={title:{default:"ImpactHub - Give with purpose",template:"%s | ImpactHub"},description:"Discover meaningful community campaigns and make a difference, one contribution at a time."};
export default function RootLayout({children,modal}:{children:React.ReactNode;modal:React.ReactNode}){
  return <html lang="en"><body><Providers><Suspense fallback={<Loading/>}><Shell overlay={modal}>{children}</Shell></Suspense></Providers></body></html>
}
