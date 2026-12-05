"use client";
import {useState} from "react";
import Image from "next/image";
import {CheckCircle2,XCircle,ChevronLeft,Clock} from "lucide-react";
import {money} from "@/lib/data";
import {STATUS_LABEL} from "@/lib/api";
import {Btn,Panel,Textarea} from "@/components/ui/Primitives";
import {ChoiceCard} from "@/components/ui/ExperienceControls";
import {useImpact} from "@/components/state/context";

// SCR-02_UC-12_Review_Campaign_Detail and SCR-01_UC-13_Approval_Decision (FR-04.1, FR-04.2).
export default function CampaignDecision(){
 const {data,currentLoad,decision,setDecision,reason,setReason,decideCampaign,go,current}=useImpact();
 const [confirming,setConfirming]=useState(false);
 const [busy,setBusy]=useState(false);
 const reviews=data.review.data?.reviews||[];
 const isPending=current.apiStatus==="PENDING_APPROVAL";
 const rejecting=decision==="Rejected";
 const reasonMissing=rejecting&&!reason.trim();
 const confirm=async()=>{setBusy(true);const ok=await decideCampaign(rejecting?"REJECTED":"APPROVED",reason);setBusy(false);if(!ok)setConfirming(false)};
 const back=<button className="textlink review-page-back mb-6" onClick={()=>go("/admin/campaigns")}><ChevronLeft size={17}/>Back to campaign review</button>;
 if(currentLoad.loading||(!currentLoad.campaign&&!currentLoad.error))return <>{back}<p className="muted">Loading the campaign…</p></>;
 if(currentLoad.error)return <>{back}<p className="status-note" role="alert">{currentLoad.error.status===404?"This campaign is no longer available. Refresh the queue.":currentLoad.error.message}</p></>;
 return <>{back}<div className="page-heading"><div className="eyebrow">Campaign review</div><h1>Review this fundraiser.</h1><p>Check that the campaign is complete and follows the platform rules, then choose the next step.</p></div>
 <div className="columns"><Panel>
  <h2>{current.title}</h2>
  <p className="muted">Organizer: <strong>{current.organizer}</strong></p>
  {current.image&&<Image className="upload-preview" src={current.image} alt={"Cover of "+current.title} width={640} height={360} unoptimized/>}
  {current.summary&&<p><strong>{current.summary}</strong></p>}
  <p className="longtext">{current.story}</p>
  <div className="summary-line"><span>Fundraising goal</span><strong>{money(current.goal)}</strong></div>
  <div className="summary-line"><span>End date</span><strong>{current.deadline||"–"}</strong></div>
  <div className="summary-line"><span>Status</span><strong>{current.apiStatus?STATUS_LABEL[current.apiStatus]:"–"}</strong></div>
  {!isPending?<p className="status-note" role="alert">This campaign is no longer pending. Refresh the list.</p>:<>
  <h3 className="mt-8 mb-4">Choose an outcome</h3>
  <div className="choice-stack"><ChoiceCard title="Approve campaign" description="Publish the campaign and allow demo donations." icon={CheckCircle2} selected={decision==="Approved"} onSelect={()=>{setDecision("Approved");setConfirming(false)}}/><ChoiceCard title="Reject campaign" description="Return to the organizer with an explanation." icon={XCircle} selected={rejecting} onSelect={()=>{setDecision("Rejected");setConfirming(false)}}/></div>
  {rejecting&&<><Textarea label="Reason for rejection *" value={reason} onChange={setReason} placeholder="Explain what must be corrected before resubmission..."/>{reasonMissing&&<p className="muted small">Explain what must be corrected before resubmission.</p>}</>}
  {!confirming?<div className="decision-actions flex"><Btn kind="ghost" onClick={()=>go("/admin/campaigns")}>Cancel</Btn><Btn disabled={reasonMissing} onClick={()=>setConfirming(true)}>{rejecting?"Reject campaign":"Approve campaign"}</Btn></div>
  :<div className="decision-confirm" role="group" aria-label="Confirm your decision"><h3>Confirm your decision</h3><p>Pending Approval → {rejecting?"Rejected":"Approved/Active"}</p><p className="muted small">{rejecting?"The campaign stays unpublished. The organizer sees your reason in My Campaigns.":"The campaign becomes public and can receive demo donations. The organizer sees the result in My Campaigns."}</p><div className="flex"><Btn kind="ghost" disabled={busy} onClick={()=>setConfirming(false)}>Cancel</Btn><Btn disabled={busy||reasonMissing} onClick={confirm}>{busy?"Saving…":"Confirm decision"}</Btn></div></div>}
  </>}
 </Panel>
 <Panel className="sticky review-context"><div className="flex mb-3"><Clock size={18}/><h3>Review activity</h3></div>
  <p className="muted">{isPending?"Submitted":"Last changed"} · {current.updatedAt?new Date(current.updatedAt).toLocaleString("en-GB"):"–"}</p>
  {reviews.length?<ul className="review-history">{reviews.map(r=><li key={r.id}><strong>{r.decision==="APPROVED"?"Approved":"Rejected"}</strong> by {r.adminName} · {new Date(r.decidedAt).toLocaleString("en-GB")}{r.comment&&<small className="block muted">{r.comment}</small>}</li>)}</ul>:<p className="muted small">No earlier decisions.</p>}
 </Panel></div></>
}
