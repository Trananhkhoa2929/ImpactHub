"use client";
import {Search} from "lucide-react";
import {Btn,Panel} from "@/components/ui/Primitives";
import {useImpact} from "@/components/state/context";
export default function PostApproval(){
 const {posts,search,setSearch,status,setStatus,statCards,go}=useImpact();
 const items=posts.filter(p=>(status==="All"||p.status===status)&&(p.title+" "+p.author).toLowerCase().includes(search.toLowerCase()));
 return <><div className="eyebrow">ADMIN WORKSPACE</div><div className="page-heading"><h1>Stories to review</h1><p>Review community submissions before they are published.</p></div>
 {statCards(["Pending","Approved","Rejected"].map(s=>({label:s,value:String(posts.filter(p=>p.status===s).length),detail:s==="Pending"?"Awaiting a decision":"Recorded decisions"})))}
 <Panel><h2>Post review queue</h2><div className="filter-row"><label className="searchbox"><Search size={18}/><input placeholder="Search stories or authors" value={search} onChange={e=>setSearch(e.target.value)}/></label><select aria-label="Post status" value={status} onChange={e=>setStatus(e.target.value)}>{["All","Pending","Approved","Rejected","Hidden"].map(s=><option key={s}>{s}</option>)}</select></div>
 {items.length?items.map(p=><div className="review-item" key={p.id}><div><h3>{p.title}</h3><p className="muted small">By {p.author}</p><span className="pill" data-status={p.status}>{p.status}</span></div><Btn kind="ghost" onClick={()=>go("/admin/posts/"+p.id)}>{p.status==="Pending"?"Review":"View decision"}</Btn></div>):<div className="human-empty"><h3>No stories in this view.</h3><p>New submissions will appear here.</p></div>}
 </Panel></>;
}
