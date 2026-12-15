"use client";
import {Search} from 'lucide-react';
import {money} from '@/lib/data';
import {Btn,Panel} from '@/components/ui/Primitives';
import {useImpact} from "@/components/state/context";

// SCR-01_UC-12_Campaign_Approval_Dashboard: the Pending Approval queue, oldest submission first (FR-04.1).
export default function CampaignApproval(){
const {data,search,setSearch,go,statCards,setDecision,setReason}=useImpact();
const queue=data.pending;
const shown=queue.data.filter(c=>(c.title+' '+c.organizer).toLowerCase().includes(search.toLowerCase()));
const oldest=queue.data[0]?.updatedAt;
return <><div className="eyebrow">ADMIN WORKSPACE</div><div className="page-heading"><h1>Campaigns to review</h1><p>Review newly submitted fundraising campaigns and manage the approval queue.</p></div>
{statCards([{label:'PENDING REVIEW',value:String(queue.data.length).padStart(2,'0'),detail:'Waiting for a decision'},{label:'OLDEST SUBMISSION',value:oldest?new Date(oldest).toLocaleDateString('en-GB'):'–',detail:'Reviewed first'}])}
<Panel><h2>Campaign review queue</h2><p className="muted">Campaigns in Pending Approval. The review is internal and is not an identity or legal check (BR-06).</p>
<div className="filter-row"><label className="searchbox"><Search size={18}/><input placeholder="Search by campaign or organizer..." value={search} onChange={e=>setSearch(e.target.value)}/></label></div>
{queue.loading&&<p className="muted">Loading the review queue…</p>}
{queue.error&&<p className="status-note" role="alert">{queue.error.message} <button className="textlink" onClick={data.reload}>Try again</button></p>}
{!queue.loading&&!queue.error&&queue.data.length===0&&<p className="muted">No campaigns are waiting for review.</p>}
{shown.map(c=><div className="review-item" key={c.id}><div><h3>{c.title}</h3><p className="muted small">Organizer: {c.organizer} · Goal {money(c.goal)} · Ends {c.deadline}</p><span className="pill" data-status="Pending">Pending Approval</span></div><Btn kind="ghost" onClick={()=>{setDecision("Approved");setReason("");go('/admin/campaigns/'+c.id)}}>Review →</Btn></div>)}
</Panel></>;
}
