"use client";
import Image from "next/image";
import {useState} from "react";
import {AnimatePresence} from "motion/react";
import * as m from "motion/react-m";
import {ChevronLeft,ChevronRight} from "lucide-react";
const slides=[{image:"community",title:"Showing up for one another",alt:"Volunteers sorting donations into boxes",label:"Community"},{image:"hero",title:"A little help when it matters",alt:"Hands passing a box of groceries",label:"Food support"},{image:"environment",title:"Everyday essentials",alt:"Hands under an outdoor water tap",label:"Clean water"}];
export function HeroArt(){
 const [index,setIndex]=useState(0);const slide=slides[index];
 return <div className="hero-visual"><div className="hero-art"><AnimatePresence initial={false}><m.div key={slide.image} className="absolute inset-0" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:.32,ease:[.22,1,.36,1]}}><Image src={"/photos/"+slide.image+".webp"} alt={slide.alt} fill sizes="(max-width: 850px) 100vw, 53vw" priority={index===0}/></m.div></AnimatePresence><div className="hero-controls"><button className="icon-btn" aria-label="Previous slide" onClick={()=>setIndex(i=>(i+2)%3)}><ChevronLeft size={20}/></button><button className="icon-btn" aria-label="Next slide" onClick={()=>setIndex(i=>(i+1)%3)}><ChevronRight size={20}/></button></div></div><div className="hero-caption"><div><small>{slide.label} · Illustrative photography</small><strong>{slide.title}</strong></div><div className="hero-dots">{slides.map((s,i)=><button key={s.image} aria-label={"Slide "+(i+1)} aria-current={index===i?"true":undefined} onClick={()=>setIndex(i)}><span className={i===index?"on":""}/></button>)}</div></div></div>
}
