"use client";
import {useState} from "react";
import {CheckCircle2,EyeOff,Trash2,ChevronLeft} from "lucide-react";
import {Btn} from "@/components/ui/Primitives";
import {ChoiceCard} from "@/components/ui/ExperienceControls";
import {useImpact} from "@/components/state/context";
export default function ReportDetail(){
 const {setPosts,flash,go,post,updatePost}=useImpact();
 const [action,setAction]=useState<"dismiss"|"hide"|"remove">("dismiss");
 const confirm=()=>{if(action==="dismiss"){updatePost(post.id,p=>({...p,reported:false}));flash("Report dismissed. The story stays visible.")}else if(action==="hide"){updatePost(post.id,p=>({...p,reported:false,hidden:true}));flash("Post hidden.")}else{setPosts(a=>a.filter(p=>p.id!==post.id));flash("Post removed.")}go("/admin/reports")};
 return <><button className="textlink review-page-back mb-6" onClick={()=>go("/admin/reports")}><ChevronLeft size={17}/>Back to reported posts</button><div className="page-heading"><h1>Review reported post</h1><p>Read the content and decide what should happen next.</p></div><div className="max-w-3xl"><article className="mb-8"><div className="eyebrow">{post.author}</div><h2 className="mb-4">{post.title}</h2><p className="longtext muted">{post.body}</p></article><h3>What should happen to this story?</h3><div className="choice-stack"><ChoiceCard title="Keep the post" description="Dismiss the report; keep the post visible." icon={CheckCircle2} selected={action==="dismiss"} onSelect={()=>setAction("dismiss")}/><ChoiceCard title="Hide post" description="Remove the post from the public feed." icon={EyeOff} selected={action==="hide"} onSelect={()=>setAction("hide")}/><ChoiceCard title="Remove post" description="Delete this post from the demo community." icon={Trash2} selected={action==="remove"} onSelect={()=>setAction("remove")}/></div><div className="decision-actions flex"><Btn kind="ghost" onClick={()=>go("/admin/reports")}>Cancel</Btn><Btn kind={action==="remove"?"danger":"primary"} onClick={confirm}>{action==="dismiss"?"Keep post":action==="hide"?"Hide post":"Remove post"}</Btn></div></div></>
}
