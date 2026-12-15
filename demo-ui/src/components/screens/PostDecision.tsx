"use client";
import {useState} from "react";
import Image from "next/image";
import {CheckCircle2,XCircle,ChevronLeft} from "lucide-react";
import {Btn,Panel,Textarea} from "@/components/ui/Primitives";
import {ChoiceCard} from "@/components/ui/ExperienceControls";
import {useImpact} from "@/components/state/context";
export default function PostDecision(){
 const {post,account,busy,reviewPost,go}=useImpact();
 const [decision,setDecision]=useState("Approved");
 const [reason,setReason]=useState("");
 const reviewable=post.status==="Pending"&&post.ownerId!==account.id;
 return <><button className="textlink review-page-back mb-6" onClick={()=>go("/admin/posts")}><ChevronLeft size={17}/> Back to posts</button><div className="page-heading"><h1>Review this story.</h1><p>By {post.author} &middot; {post.status}</p></div><Panel><h2>{post.title}</h2>{post.image&&<Image src={post.image} alt="Submitted image" width={640} height={400} unoptimized/>}<p className="longtext">{post.body}</p>{post.reviewReason&&<p className="muted">Previous decision: {post.reviewReason}</p>}{reviewable?<><h3>Choose an outcome</h3><div className="choice-stack"><ChoiceCard title="Approve story" description="Publish it in the public community." icon={CheckCircle2} selected={decision==="Approved"} onSelect={()=>setDecision("Approved")}/><ChoiceCard title="Return to author" description="Explain what should be changed." icon={XCircle} selected={decision==="Rejected"} onSelect={()=>setDecision("Rejected")}/></div>{decision==="Rejected"&&<Textarea label="Reason for rejection *" value={reason} onChange={setReason}/>}<div className="decision-actions flex"><Btn kind="ghost" onClick={()=>go("/admin/posts")}>Cancel</Btn><Btn disabled={busy||(decision==="Rejected"&&!reason.trim())} onClick={()=>void reviewPost(post.id,decision,reason)}>{decision==="Approved"?"Approve post":"Reject post"}</Btn></div></>:<p className="muted">{post.ownerId===account.id?"You cannot review your own story.":"This story is no longer awaiting a decision."}</p>}</Panel></>;
}
