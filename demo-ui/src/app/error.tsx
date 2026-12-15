"use client";
import {AlertCircle,RotateCcw} from "lucide-react";
export default function ErrorPage({reset}:{error:Error&{digest?:string};reset:()=>void}){
return <section className="panel center max-w-xl mx-auto"><AlertCircle size={40} className="mx-auto mb-4 text-primary"/><h1 className="text-2xl mb-4">Something went wrong</h1><p className="muted">Your demo data is still stored locally. Please try again.</p><button className="btn btn-primary" onClick={reset}><RotateCcw size={16}/>Try again</button></section>
}
