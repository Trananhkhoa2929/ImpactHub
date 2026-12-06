"use client";
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { Check, MoreHorizontal } from "lucide-react";
import type { LucideIcon } from "lucide-react";
export function ChoiceCard({title,description,icon:Icon,selected,onSelect}:{title:string;description?:string;icon:LucideIcon;selected:boolean;onSelect:()=>void}){
 return <button type="button" className="choice-card" aria-pressed={selected} onClick={onSelect}><span className="choice-icon"><Icon size={21}/></span><span className="choice-copy"><strong>{title}</strong>{description&&<small>{description}</small>}</span>{selected&&<Check size={19} className="choice-mark"/>}</button>
}
export function ActionsMenu({items,label="More actions"}:{label?:string;items:{label:string;onSelect:()=>void;danger?:boolean}[]}){
 return <Dropdown.Root modal={false}><Dropdown.Trigger asChild><button type="button" className="icon-btn" aria-label={label}><MoreHorizontal size={22}/></button></Dropdown.Trigger><Dropdown.Portal><Dropdown.Content className="radix-menu" sideOffset={6} align="end">{items.map(item=><Dropdown.Item key={item.label} onSelect={()=>window.setTimeout(item.onSelect,0)} className={item.danger?"text-red-700":undefined}>{item.label}</Dropdown.Item>)}</Dropdown.Content></Dropdown.Portal></Dropdown.Root>
}
