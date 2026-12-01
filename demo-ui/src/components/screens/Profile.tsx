"use client";
import {Edit3,ChevronRight,Heart,LayoutDashboard,ShieldCheck,User} from "lucide-react";
import {Btn} from "@/components/ui/Primitives";
import {avatar} from "@/lib/presentation";
import {money} from "@/lib/data";
import {useImpact} from "@/components/state/context";
export default function Profile(){
 const {account,go,donations,ownCampaigns}=useImpact();
 return <div className="profile-layout"><div className="page-heading"><h1>My profile</h1><p>A little about you and the good you are doing.</p></div><div className="profile-identity"><span className="avatar large">{avatar(account.name)}</span><div className="min-w-0"><h2>{account.name}</h2><p>{account.email}</p></div><div className="profile-edit"><Btn kind="outline" onClick={()=>go("/profile/edit")}><Edit3 size={16}/>Edit profile</Btn></div></div><section className="mb-10"><h3>About me</h3><p className="profile-bio">{account.bio||"Add a few words about the causes that matter to you."}</p><div className="profile-role"><div className="flex"><ShieldCheck size={19} className="text-primary"/><span>Account role</span></div><span className="pill">{account.role}</span></div><p className="muted small">Roles are managed by administrators.</p></section><section><h2>Your impact</h2><div className="profile-links"><button onClick={()=>go("/donations")}><Heart size={22}/><span><strong>My donations</strong><small>{donations.length} contributions · {money(donations.reduce((n,d)=>n+d.amount,0))} donated</small></span><ChevronRight size={18}/></button><button onClick={()=>go("/my-campaigns")}><LayoutDashboard size={22}/><span><strong>My campaigns</strong><small>{ownCampaigns.length} campaigns</small></span><ChevronRight size={18}/></button><button onClick={()=>go("/profile/edit")}><User size={22}/><span><strong>Account settings</strong><small>Manage your profile information</small></span><ChevronRight size={18}/></button></div></section></div>
}
