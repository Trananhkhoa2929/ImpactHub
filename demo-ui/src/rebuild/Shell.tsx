"use client";
import {useState,useEffect,useRef,useCallback,type ReactNode} from "react";
import Link from "next/link";
import Image from "next/image";
import * as Dialog from "@radix-ui/react-dialog";
import {useRouter} from "next/navigation";
import {ArrowRight,Heart,ChevronDown,Menu,X,Search,UserCircle,Compass,MessageCircle,Wallet,Users,ShieldCheck,BookOpen,Flag,LayoutDashboard,Check} from "lucide-react";
import {useImpactController} from "./model";
import {ModelContext,useModel} from "./context";
import {Button,Action,Field,TextArea,Choice,Empty,Loading} from "./primitives";
import {DeskNav,FocusHeader} from "./DeskShell";
import {ModuleNavigation,ModuleGate} from "./ModuleNavigation";

const navigationGroups=[
 {label:"Platform",className:"is-platform",heading:"Make a difference",image:"community",desc:"Discover the tools to raise funds and support a cause.",href:"/campaigns",groups:[
 {heading:"FUNDRAISING",items:[{title:"Discover campaigns",desc:"Find a cause close to your heart",href:"/campaigns",Icon:Compass},{title:"Start a fundraiser",desc:"Tell your story and set a goal",href:"/campaigns/create",Icon:Heart},{title:"My campaigns",desc:"Manage your fundraisers",href:"/my-campaigns",Icon:LayoutDashboard}]},
 {heading:"YOUR IMPACT",items:[{title:"Donation history",desc:"Track your contributions",href:"/donations",Icon:Wallet},{title:"Profile",desc:"Your account and settings",href:"/profile",Icon:UserCircle},{title:"Community",desc:"Connect with others",href:"/community",Icon:MessageCircle}]}]},
 {label:"Community",className:"is-community",heading:"Good things grow together",image:"hero",desc:"Meet the people behind the causes.",href:"/community",groups:[
 {heading:"GET INVOLVED",items:[{title:"Community forum",desc:"Read community stories",href:"/community",Icon:Users},{title:"Share a story",desc:"Start a conversation",href:"/community/create",Icon:BookOpen},{title:"Find a conversation",desc:"Search stories",href:"/community/search",Icon:Search}]},
 {heading:"MAKE A DIFFERENCE",items:[{title:"Explore campaigns",desc:"Discover a fundraiser",href:"/campaigns",Icon:Heart},{title:"About ImpactHub",desc:"Learn about our purpose",href:"/about",Icon:Compass}]}]},
 {label:"Resources",className:"is-resources",heading:"We're here to help",image:"education",desc:"Find everything you need to take the next step.",href:"/about",groups:[
 {heading:"YOUR RESOURCES",items:[{title:"About us",desc:"Our purpose and approach",href:"/about",Icon:BookOpen},{title:"Account settings",desc:"Update your profile",href:"/profile/edit",Icon:UserCircle},{title:"My donations",desc:"Review demo contributions",href:"/donations",Icon:Wallet}]},
 {heading:"DEMO ADMINISTRATION",items:[{title:"Campaign approval",desc:"Review submissions",href:"/admin/campaigns",Icon:ShieldCheck},{title:"Post approval",desc:"Review submitted stories",href:"/admin/posts",Icon:BookOpen},{title:"Reported posts",desc:"Review community reports",href:"/admin/reports",Icon:Flag},{title:"User management",desc:"Manage demo roles",href:"/admin/users",Icon:Users}]}]}
];
const primaryDestinations=new Set(["/campaigns","/campaigns/create","/community","/my-campaigns","/donations","/profile","/about"]);
const nav=[{...navigationGroups[2],label:"More",groups:navigationGroups.flatMap(group=>group.groups).map(group=>({...group,items:group.items.filter(item=>!primaryDestinations.has(item.href))})).filter(group=>group.items.length>0)}];
export function Brand(){return <Link href="/" className="rb-brand" aria-label="ImpactHub home"><span className="rb-brand-mark"><Heart size={19} strokeWidth={2.5}/></span>ImpactHub</Link>}
function Navigation(){
 const m=useModel();
 const [active,setActive]=useState<string|null>(null);
 const [mobile,setMobile]=useState(false);
 const [accountOpen,setAccountOpen]=useState(false);
 const [search,setSearch]=useState(false);
 const [query,setQuery]=useState("");
 const headerRef=useRef<HTMLElement>(null);
 const activeRef=useRef<string|null>(null);
 const pinned=useRef<string|null>(null);
 const focusFirst=useRef<string|null>(null);
 const openTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const closeTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const clearOpen=useCallback(()=>{if(openTimer.current!==null){clearTimeout(openTimer.current);openTimer.current=null}},[]);
 const clearClose=useCallback(()=>{if(closeTimer.current!==null){clearTimeout(closeTimer.current);closeTimer.current=null}},[]);
 const show=useCallback((label:string|null)=>{activeRef.current=label;setActive(label)},[]);
 const closeMenu=useCallback(()=>{clearOpen();clearClose();pinned.current=null;focusFirst.current=null;show(null)},[clearOpen,clearClose,show]);
 const reset=useCallback(()=>{closeMenu();setMobile(false);setAccountOpen(false)},[closeMenu]);
 const desktopHover=()=>window.matchMedia("(min-width:1280px) and (hover:hover) and (pointer:fine)").matches;
 const enterMenu=(label:string)=>{
  if(!desktopHover())return;
  clearOpen();clearClose();
  if(pinned.current||activeRef.current===label)return;
  // Ignore accidental passes across adjacent tabs while approaching the open panel.
  openTimer.current=setTimeout(()=>{openTimer.current=null;if(!pinned.current)show(label)},activeRef.current?260:130);
 };
 const leaveHeader=()=>{
  if(!desktopHover())return;
  clearOpen();clearClose();
  if(!pinned.current)closeTimer.current=setTimeout(()=>{closeTimer.current=null;show(null)},480);
 };
 const toggleMenu=(label:string)=>{
  clearOpen();clearClose();
  if(!desktopHover()){
   if(activeRef.current===label)closeMenu();else{pinned.current=label;show(label)}
  }else if(pinned.current===label){closeMenu()}
  else{pinned.current=label;show(label)}
 };
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{
   if(e.key==="Escape"){
    const label=activeRef.current;
    if(label)headerRef.current?.querySelector<HTMLButtonElement>('button[aria-controls="rb-menu-'+label+'"]')?.focus();
    reset();
   }
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();reset();setSearch(v=>!v)}
  };
  const outside=(e:PointerEvent)=>{if(!headerRef.current?.contains(e.target as Node))reset()};
  const resize=()=>reset();
  const media=window.matchMedia("(min-width:1280px) and (hover:hover) and (pointer:fine)");
  document.addEventListener("keydown",key);document.addEventListener("pointerdown",outside);media.addEventListener("change",resize);
  return()=>{document.removeEventListener("keydown",key);document.removeEventListener("pointerdown",outside);media.removeEventListener("change",resize);clearOpen();clearClose()};
 },[reset,clearOpen,clearClose]);
 useEffect(()=>{if(active&&focusFirst.current===active){const timer=setTimeout(()=>{if(activeRef.current===active&&focusFirst.current===active){focusFirst.current=null;document.getElementById("rb-menu-"+active)?.querySelector<HTMLAnchorElement>("a")?.focus()}},180);return()=>clearTimeout(timer)}},[active]);
 const items=navigationGroups.flatMap(n=>n.groups.flatMap(g=>g.items)).filter((x,i,a)=>a.findIndex(v=>v.href===x.href)===i);
 return <><header ref={headerRef} className="rb-nav" onMouseEnter={clearClose} onMouseLeave={leaveHeader} onBlur={e=>{if(e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))closeMenu()}}><Brand/><nav aria-label="Main navigation" className={"rb-nav-links"+(mobile?" open":"")}><ModuleNavigation onNavigate={reset}/>{nav.map(n=><div key={n.label} className={"navbar_dropdown2_wrapper"+(active===n.label?" is-active":"")} onMouseEnter={()=>enterMenu(n.label)} onMouseLeave={clearOpen}>
 <button type="button" className="navbar_dropdown_block" aria-expanded={active===n.label} aria-controls={"rb-menu-"+n.label} onClick={()=>toggleMenu(n.label)} onKeyDown={e=>{if(e.key==="ArrowDown"){e.preventDefault();pinned.current=n.label;clearOpen();clearClose();if(activeRef.current===n.label){document.getElementById("rb-menu-"+n.label)?.querySelector<HTMLAnchorElement>("a")?.focus()}else{focusFirst.current=n.label;show(n.label)}}}}>{n.label}<ChevronDown size={16}/></button>
 <div id={"rb-menu-"+n.label} className={"navbar_dropdown "+n.className+(active===n.label?" is-active":"")} inert={active!==n.label} onMouseEnter={()=>{clearOpen();clearClose()}}><div className="rb-menu-groups">{n.groups.filter(g=>g.items.some(item=>!item.href.startsWith("/admin/")||m.hasRole("ADMIN"))).map(g=><div key={g.heading}><p className="rb-menu-heading">{g.heading}</p>{g.items.filter(item=>!item.href.startsWith("/admin/")||m.hasRole("ADMIN")).map(({title,desc,href,Icon})=><Link key={href} className="rb-menu-item" href={href} onClick={reset}><span className="rb-menu-icon"><Icon size={22}/></span><span><strong>{title}</strong><small>{desc}</small></span></Link>)}</div>)}</div><div className="rb-menu-feature"><Image src={"/photos/"+n.image+".webp"} width={400} height={200} alt=""/><h4>{n.heading}</h4><p>{n.desc}</p><Link href={n.href} onClick={reset}>Learn more <ArrowRight size={16}/></Link></div></div></div>)}<Link href="/about" style={{color:"var(--ink)",padding:"12px"}} onMouseEnter={()=>{if(desktopHover()&&!pinned.current){clearOpen();clearClose();closeTimer.current=setTimeout(closeMenu,260)}}} onMouseLeave={clearClose} onClick={reset}>About</Link></nav>
 <div className="rb-nav-actions"><button className="rb-icon" aria-label="Quick search (Ctrl+K)" onClick={()=>{reset();setSearch(true)}}><Search size={20}/></button>{m.account.loggedIn?<div className="rb-account"><button className="rb-icon" aria-label="Account menu" aria-expanded={accountOpen} onClick={()=>{closeMenu();setAccountOpen(v=>!v)}}><UserCircle size={24}/></button>{accountOpen&&<div className="rb-account-menu"><p style={{padding:12}}><strong>{m.account.name}</strong></p>{[["My profile","/profile"],["My campaigns","/my-campaigns"],["My donations","/donations"],["Admin workspace","/admin/campaigns"]].filter(([,b])=>!b.startsWith("/admin/")||m.hasRole("ADMIN")).map(([a,b])=><Link key={b} href={b} onClick={reset}>{a}</Link>)}<button onClick={()=>{void m.logout();reset()}}>Sign out</button></div>}</div>:<Action href="/login" tone="outline">Log in</Action>}<Button onClick={()=>m.auth()&&m.go("/campaigns/create")}>Start a fundraiser</Button><button className="rb-icon rb-nav-mobile" aria-label="Toggle navigation" aria-expanded={mobile} onClick={()=>{closeMenu();setMobile(v=>!v)}}>{mobile?<X size={24}/>:<Menu size={24}/>}</button></div></header>
 <Dialog.Root open={search} onOpenChange={setSearch}><Dialog.Portal><Dialog.Overlay className="rb-dialog-overlay"/><Dialog.Content className="rb-dialog rb-stack"><Dialog.Title>Quick navigation</Dialog.Title><Dialog.Description>Search for a page or action.</Dialog.Description><Dialog.Close asChild><button className="rb-icon rb-dialog-close" aria-label="Close search"><X/></button></Dialog.Close><Field label="Search pages" value={query} onChange={setQuery}/>{items.filter(x=>(!x.href.startsWith("/admin/")||m.hasRole("ADMIN"))&&x.title.toLowerCase().includes(query.toLowerCase())).map(x=><Link key={x.href} href={x.href} onClick={()=>{setSearch(false);reset()}}>{x.title} <ArrowRight size={16}/></Link>)}</Dialog.Content></Dialog.Portal></Dialog.Root></>
}
function Footer(){const m=useModel();return <footer className="rb-footer"><div className="rb-wide"><div className="rb-footer-grid"><div><Brand/><p>A space to support meaningful causes and grow together.</p><small>Student demo · No real payments</small></div>{[["Platform",["Campaigns","/campaigns"],["Start a fundraiser","/campaigns/create"],["Community","/community"]],["Your impact",["Profile","/profile"],["My campaigns","/my-campaigns"],["Donations","/donations"]],["Resources",["About","/about"],["Campaign review","/admin/campaigns"],["Reported posts","/admin/reports"],["User management","/admin/users"]]].map(([heading,...links])=><div key={String(heading)}><h4>{heading}</h4>{links.map(item=>{const [label,href]=item as string[];return href.startsWith("/admin/")&&!m.hasRole("ADMIN")?null:<Link key={href} href={href}>{label}</Link>})}</div>)}</div><div className="rb-footer-bottom">ImpactHub 2026 · Student project. No real money is collected.</div></div></footer>}
function Modals(){const m=useModel();const modal=m.modal;const close=m.close;const submitAuth=()=>void m.submitAuth(modal==="register");const confirm=()=>{if(modal==="delete-post")void m.deletePost();else if(modal==="close-campaign")void m.closeCampaign();else if(modal==="change-role")void m.changeRole();};
 return <Dialog.Root open={!!modal} onOpenChange={v=>{if(!v)close()}}><Dialog.Portal><Dialog.Overlay className="rb-dialog-overlay"/><Dialog.Content className="rb-dialog rb-stack"><Dialog.Title asChild><h2>{({"login":"Welcome back","register":"Join ImpactHub","share":"Share a story","report":"Report this post","edit-post":"Edit your story","delete-post":"Delete post?","close-campaign":"Close campaign?","change-role":"Confirm role change"})[modal as Exclude<typeof modal,"">]||"ImpactHub"}</h2></Dialog.Title><Dialog.Description className="rb-sr">Review the information and choose an action.</Dialog.Description><Dialog.Close asChild><button className="rb-icon rb-dialog-close" aria-label="Close dialog"><X size={20}/></button></Dialog.Close>
 {(modal==="login"||modal==="register")&&<>{modal==="register"&&<Field label="Full name" value={m.authName} onChange={m.setAuthName}/>}<Field label="Email" value={m.authEmail} onChange={m.setAuthEmail} type="email"/><Field label="Password" value={m.authPass} onChange={m.setAuthPass} type="password"/>{modal==="register"&&<><Field label="Confirm password" type="password" value={m.authConfirm} onChange={m.setAuthConfirm}/><label className="rb-check"><input type="checkbox" checked={m.authTerms} onChange={e=>m.setAuthTerms(e.target.checked)}/> I agree to the demo terms of use.</label></>}<Button tone="blue" disabled={m.pending} onClick={submitAuth}>{modal==="login"?"Log in":"Create account"}</Button><Button tone="link" onClick={()=>m.setModal(modal==="login"?"register":"login")}>{modal==="login"?"Create an account":"Log in"}</Button></>}
 {modal==="share"&&<><p>Copy the link to share with your community.</p><Button tone="blue" onClick={async()=>{try{await navigator.clipboard.writeText(window.location.href);close();m.flash("Link copied.")}catch{m.flash("Could not copy the link.")}}}>Copy link</Button></>}
 {modal==="report"&&<><p>Choose a reason for your report.</p>{["Spam / advertising","Harassment","Misleading content","Hate speech","Other"].map(x=><Choice key={x} selected={m.reportReason===x} onClick={()=>m.setReportReason(x)}>{x}</Choice>)}<TextArea label="Additional details" value={m.reportDetails} onChange={m.setReportDetails}/><Button tone="blue" disabled={m.pending} onClick={()=>void m.reportPost()}>Submit report</Button></>}
 {modal==="edit-post"&&<><TextArea label="Post text" value={m.postBody} onChange={m.setPostBody}/><Button tone="blue" disabled={m.pending} onClick={()=>void m.editPost()}>Save changes</Button></>}
 {["delete-post","close-campaign","change-role"].includes(modal)&&<><p>{modal==="delete-post"?"This will remove the story from the demo community.":modal==="close-campaign"?"This stops new contributions to the fundraiser.":"Assign the "+m.role+" role to this demo account?"}</p><div className="rb-row"><Button tone="outline" onClick={close}>Cancel</Button><Button tone={modal==="change-role"?"blue":"danger"} disabled={m.pending} onClick={confirm}>Confirm</Button></div></>}
 </Dialog.Content></Dialog.Portal></Dialog.Root>
}
export function Intercepted({title,children}:{title:string;children:ReactNode}){const router=useRouter();return <Dialog.Root open onOpenChange={v=>{if(!v)router.back()}}><Dialog.Portal><Dialog.Overlay className="rb-dialog-overlay"/><Dialog.Content className="rb-dialog rb-drawer"><Dialog.Title className="rb-sr">{title}</Dialog.Title><Dialog.Description className="rb-sr">Review the details.</Dialog.Description><Dialog.Close asChild><button className="rb-icon rb-dialog-close" aria-label="Close preview"><X/></button></Dialog.Close>{children}</Dialog.Content></Dialog.Portal></Dialog.Root>}
export default function Shell({children,overlay}:{children:ReactNode;overlay?:ReactNode}){
 const model=useImpactController(),path=model.path;
 const admin=path.startsWith("/admin/");
 const desk=admin||/^\/(profile(?:\/|$)|my-campaigns$|donations$)/.test(path);
 const focus=/^\/(login|register|campaigns\/create|community\/create)$/.test(path)||/\/donate$/.test(path);
 const protectedPage=desk||/^\/(campaigns\/create|community\/create)$/.test(path)||/\/donate$/.test(path);
 const missing=/^\/(?:admin\/)?campaigns\/[^/]+/.test(path)&&!path.endsWith('/create')&&!model.current.id||/^\/(?:community|admin\/(?:reports|posts))\/[^/]+$/.test(path)&&!['/community/create','/community/search'].includes(path)&&!model.post||/^\/admin\/users\/[^/]+$/.test(path)&&!model.member.id;
 const denial=protectedPage&&!model.account.loggedIn?'Sign in to continue.':admin&&!model.hasRole('ADMIN')?'Administrator access required.':path==='/campaigns/create'&&!model.hasRole('ORGANIZER')&&!model.hasRole('ADMIN')?'An organizer role is required.':path.endsWith('/donate')&&!model.hasRole('DONOR')?'A donor role is required.':'';
 const problem=!model.ready?<Loading/>:model.loadError?<Empty title="Cannot connect to ImpactHub"><p>{model.loadError}</p><Button onClick={()=>void model.refresh().catch(e=>model.flash(e.message))}>Retry</Button></Empty>:denial?<ModuleGate path={path}><Empty title={denial}><Action href="/login">Log in</Action><Action href="/campaigns" tone="outline">Back to campaigns</Action></Empty></ModuleGate>:missing?<Empty title="This item is unavailable"><Action href="/campaigns">Back to campaigns</Action></Empty>:null;

 return <ModelContext.Provider value={model}><div className={"rb-app"+(desk?" rb-desk":focus?" rb-focus":" rb-public")}>{desk?<DeskNav admin={admin}/>:focus?<FocusHeader/>:<Navigation key={path}/>}<main className="rb-main" data-route={path}>{problem||children}</main>{!problem&&overlay}{!desk&&!focus&&<Footer/>}{model.notice&&<div role="status" className="rb-toast"><Check size={18}/>{model.notice}<button className="rb-icon" aria-label="Dismiss message" onClick={()=>model.setNotice("")}><X size={18}/></button></div>}<Modals/></div></ModelContext.Provider>
}
