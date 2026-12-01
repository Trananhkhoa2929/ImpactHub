"use client";
import { useMemo, useSyncExternalStore } from "react";
const memory=new Map<string,string>();
const listeners=new Set<()=>void>();
function subscribe(fn:()=>void) {
  listeners.add(fn);
  window.addEventListener("storage",fn);
  return ()=>{listeners.delete(fn);window.removeEventListener("storage",fn)};
}
function read(key:string,fallback:string) {
  if(typeof window==="undefined")return fallback;
  if(memory.has(key))return memory.get(key)!;
  try{return localStorage.getItem(key)??fallback}catch{return fallback}
}
export function useStored<T>(key:string,initial:T):[T,React.Dispatch<React.SetStateAction<T>>]{
  const fallback=JSON.stringify(initial);
  const raw=useSyncExternalStore(subscribe,()=>read(key,fallback),()=>fallback);
  const value=useMemo(()=>{try{return JSON.parse(raw) as T}catch{return initial}},[raw,initial]);
  function setValue(next:React.SetStateAction<T>){
    let previous:T;
    try{previous=JSON.parse(read(key,fallback)) as T}catch{previous=initial}
    const updated=typeof next==="function"?(next as (old:T)=>T)(previous):next;
    const json=JSON.stringify(updated);
    try{localStorage.setItem(key,json);memory.delete(key)}catch{memory.set(key,json)}
    listeners.forEach(fn=>fn());
  }
  return [value,setValue];
}
