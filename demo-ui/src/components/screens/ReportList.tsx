"use client";
import {ShieldCheck} from 'lucide-react';
import {Btn,Panel} from '@/components/ui/Primitives';
import {useImpact} from "@/components/state/context";
export default function ReportList(){
const {posts,reportReasons,go}=useImpact();
return <><div className="breadcrumb">Admin dashboard / Reported posts</div><div className="page-heading"><h1>Reported forum posts</h1><p>Review reported forum content and apply a moderation action only when needed.</p></div><Panel><h2>Reports awaiting review</h2><div className="table-wrap"><table><thead><tr><th>Report ID</th><th>Post / author</th><th>Reason</th><th>Reported date</th><th>Post status</th><th>Action</th></tr></thead><tbody>{posts.filter(p=>p.reported).map(p=><tr key={p.id}><td data-label="Report">POST-{p.id}</td><td>{p.title}<p className="muted small">{p.author}</p></td><td data-label="Reason">{reportReasons[p.id]||"Community report"}</td><td data-label="Reported">{p.reportDate?new Date(p.reportDate).toLocaleDateString():"Not recorded"}</td><td data-label="Status"><span className="pill">{p.status}</span></td><td><Btn kind="ghost" onClick={()=>go('/admin/reports/'+p.id)}>Review</Btn></td></tr>)}</tbody></table></div>{!posts.some(p=>p.reported)&&<div className="center"><ShieldCheck size={35}/><h3>All caught up.</h3><p>There are no reports waiting for you right now.</p></div>}</Panel></>;
}
