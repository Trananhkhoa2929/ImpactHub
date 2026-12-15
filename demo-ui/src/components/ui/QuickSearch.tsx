"use client";
import { Command } from "cmdk";
import * as Dialog from "@radix-ui/react-dialog";
import { useEffect,useState } from "react";
import { Search, X, ChevronRight } from "lucide-react";
const defaultDestinations:[string,string][]=[["Home","/"],["Explore campaigns","/campaigns"],["Community forum","/community"],["Start a campaign","/campaigns/create"],["My campaigns","/my-campaigns"],["My donations","/donations"],["My profile","/profile"],["Campaign approval","/admin/campaigns"],["Reported forum posts","/admin/reports"],["User management","/admin/users"],["Sign in","/login"],["Register","/register"]];
export function QuickSearch({go,destinations=defaultDestinations}:{go:(url:string)=>void;destinations?:[string,string][]}){
  const [open,setOpen]=useState(false);
  useEffect(()=>{const onKey=(event:KeyboardEvent)=>{if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==="k"){event.preventDefault();setOpen(v=>!v)}};document.addEventListener("keydown",onKey);return()=>document.removeEventListener("keydown",onKey)},[]);
  return <Dialog.Root open={open} onOpenChange={setOpen}><Dialog.Trigger asChild><button className="icon-btn quick-search" aria-label="Quick search (Ctrl+K)" title="Quick search (Ctrl+K)"><Search size={19}/></button></Dialog.Trigger><Dialog.Portal><Dialog.Overlay className="modal-overlay"/><Dialog.Content className="modal command-dialog"><Dialog.Title className="sr-only">Quick navigation</Dialog.Title><Dialog.Description className="sr-only">Search pages and press Enter to navigate.</Dialog.Description><Command loop><div className="flex px-2"><Search size={18}/><Command.Input placeholder="Find a page or action..." autoFocus/><Dialog.Close asChild><button className="icon-btn" aria-label="Close search"><X size={18}/></button></Dialog.Close></div><Command.List><Command.Empty>No matching pages. Try another search.</Command.Empty><Command.Group heading="Navigate">{destinations.map(([label,url])=><Command.Item key={url} value={label} onSelect={()=>{setOpen(false);go(url)}}><div className="between">{label}<ChevronRight size={15}/></div></Command.Item>)}</Command.Group></Command.List></Command></Dialog.Content></Dialog.Portal></Dialog.Root>
}
