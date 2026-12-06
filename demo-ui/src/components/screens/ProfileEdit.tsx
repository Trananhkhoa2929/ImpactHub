"use client";
import {useState} from "react";
import {ChevronLeft} from "lucide-react";
import {Btn,Field,Textarea} from "@/components/ui/Primitives";
import {useImpact} from "@/components/state/context";
export default function ProfileEdit(){
 const {account,saveProfile,busy,go}=useImpact();
 const [draft,setDraft]=useState<Partial<Pick<typeof account,"name"|"email"|"bio">>>({});
 const name=draft.name??account.name,email=draft.email??account.email,bio=draft.bio??account.bio;
 const save=()=>void saveProfile(name,email,bio);
 return <div className="form-panel"><button className="textlink mb-6" onClick={()=>go("/profile")}><ChevronLeft size={17}/>Back to profile</button><div className="page-heading"><h1>Edit profile</h1><p>Let the community get to know you.</p></div><Field label="Full name" value={name} onChange={v=>setDraft(d=>({...d,name:v}))}/><Field label="Email" value={email} type="email" onChange={v=>setDraft(d=>({...d,email:v}))}/><Textarea label="Short bio" value={bio} onChange={v=>setDraft(d=>({...d,bio:v}))}/><div className="flex"><Btn disabled={busy} onClick={save}>Save changes</Btn><Btn kind="ghost" onClick={()=>go("/profile")}>Cancel</Btn></div></div>
}
