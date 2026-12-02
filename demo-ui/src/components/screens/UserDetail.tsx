"use client";
import {useState} from "react";
import {Heart,ShieldCheck,LayoutDashboard,ChevronLeft} from "lucide-react";
import {Btn} from "@/components/ui/Primitives";
import {ChoiceCard} from "@/components/ui/ExperienceControls";
import {avatar} from "@/lib/presentation";
import {useImpact} from "@/components/state/context";
export default function UserDetail(){
 const {setModal,setSelectedMember,setRole,go,member}=useImpact();
 const [draft,setDraft]=useState<string|null>(null);
 const selected=draft??member.role;
 return <><button className="textlink review-page-back mb-6" onClick={()=>go("/admin/users")}><ChevronLeft size={17}/>Back to users</button><div className="page-heading"><h1>Account detail</h1><p>Choose what this member can do in the demo community.</p></div><div className="max-w-2xl"><div className="profile-identity"><span className="avatar large">{avatar(member.name)}</span><div className="min-w-0"><h2>{member.name}</h2><p>{member.email}</p></div></div><div className="summary-line mb-6"><span>Current role</span><span className="pill">{member.role}</span></div><h3>Assign role</h3><div className="choice-stack">{([{title:"Donor",description:"Give to campaigns and join community discussions.",icon:Heart},{title:"Organizer",description:"Create and manage fundraising campaigns.",icon:LayoutDashboard},{title:"Admin",description:"Review campaigns and moderate the community.",icon:ShieldCheck}]).map(item=><ChoiceCard key={item.title} {...item} selected={selected===item.title} onSelect={()=>setDraft(item.title)}/>)}</div><div className="decision-actions flex"><Btn onClick={()=>{setRole(selected);setSelectedMember(member.id);setModal("change-role")}}>Save changes</Btn></div></div></>
}
