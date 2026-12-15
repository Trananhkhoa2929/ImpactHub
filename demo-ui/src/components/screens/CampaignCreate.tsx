"use client";
import Image from 'next/image';
import {Check} from 'lucide-react';
import {Btn,Panel,Field,Textarea} from '@/components/ui/Primitives';
import {useImpact} from "@/components/state/context";
import {STATUS_LABEL} from '@/lib/api';
import type {CampaignStatus} from '@/lib/data';

// SCR-01_UC-10_Create_Campaign and SCR-02_UC-11_Edit_Campaign. The category picker of the prototype is not built:
// PA2 has no campaign category and Campaign has no such attribute (PA3 §6.2.6).
export default function CampaignCreate(){
const {campaignImage,setCampaignImage,campaignTitle,setCampaignTitle,campaignSummary,setCampaignSummary,campaignStory,setCampaignStory,campaignGoal,setCampaignGoal,campaignEnd,setCampaignEnd,setCampaignCover,campaignErrors,setCampaignErrors,campaignBusy,editingCampaign,editingStatus,flash,go,saveCampaign}=useImpact();
const status=editingStatus as CampaignStatus|'';
const editingActive=status==='ACTIVE';
const pickCover=(file:File|null)=>{
  if(!file)return;
  if(!['image/png','image/jpeg'].includes(file.type)){setCampaignErrors(e=>({...e,cover:'Choose a PNG or JPG cover image.'}));return}
  if(file.size>2*1024*1024){setCampaignErrors(e=>({...e,cover:'Choose a cover image smaller than 2 MB.'}));return}
  // UC-10 A1: the latest selected image is used.
  setCampaignCover(file);
  setCampaignErrors(e=>{const next={...e};delete next.cover;return next});
  const reader=new FileReader();reader.onload=()=>{setCampaignImage(String(reader.result||''));flash('Cover image selected.')};reader.readAsDataURL(file);
};
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
return <><div className="eyebrow">CAMPAIGN SETUP</div><div className="page-heading between"><div><h1>{editingCampaign!==null?'Edit your fundraiser':'Tell us about your cause'}</h1><p>Tell your story and set a fundraising goal. Save a draft before submitting for review.</p>{status&&<p className="muted small">Current status: <span className="pill" data-status={status==='ACTIVE'?'Approved':status==='PENDING_APPROVAL'?'Pending':STATUS_LABEL[status]}>{STATUS_LABEL[status]}</span></p>}</div><Btn kind="outline" onClick={()=>go('/my-campaigns')}>Back to campaigns</Btn></div>
{editingActive&&<p className="status-note info" role="note">This campaign is public. If you change it, it goes back to Pending Approval and is hidden until an administrator approves it again. Donations already received are kept.</p>}
{status==='REJECTED'&&<p className="status-note info" role="note">Saving your changes moves this campaign back to Draft. Send it for review again when it is ready.</p>}
<div className="columns"><Panel><h2>Start with the story</h2><p className="muted">All fields marked * are required before submission.</p>
<Field label="Campaign title *" value={campaignTitle} onChange={setCampaignTitle} placeholder="Enter a clear and meaningful title" error={campaignErrors.title}/>
<Field label="Short summary *" value={campaignSummary} onChange={setCampaignSummary} placeholder="Describe the purpose of your campaign" hint={`${campaignSummary.length}/200 characters`} error={campaignErrors.summary}/>
<Textarea label="Your story *" value={campaignStory} onChange={setCampaignStory} rows={8} placeholder="Explain the need, who benefits, and how donations will help..." error={campaignErrors.story}/><p className="muted small">Use realistic goals and describe how the funds will be used.</p>
<Field label="Fundraising goal (VND) *" type="number" value={campaignGoal} onChange={setCampaignGoal} min="1" error={campaignErrors.goalAmount}/>
<Field label="End date *" type="date" value={campaignEnd} onChange={setCampaignEnd} min={today} hint="The last day on which donations are accepted (Vietnam time)." error={campaignErrors.deadline}/>
<label className="field"><span>Cover image *</span><input type="file" accept="image/png,image/jpeg" aria-invalid={campaignErrors.cover?true:undefined} onChange={e=>pickCover(e.target.files?.[0]||null)}/><small>PNG or JPG · up to 2 MB · recommended 16:9</small>{campaignErrors.cover&&<small className="field-error" role="alert">{campaignErrors.cover}</small>}</label>
{campaignImage&&<Image className="upload-preview" src={campaignImage} alt="Campaign cover preview" width={480} height={270} unoptimized/>}
<div className="flex">{editingActive
 ?<Btn disabled={campaignBusy} onClick={()=>saveCampaign(true)}>{campaignBusy?'Saving…':'Save and send for review'}</Btn>
 :<><Btn kind="outline" disabled={campaignBusy} onClick={()=>saveCampaign(false)}>Save draft</Btn><Btn disabled={campaignBusy} onClick={()=>saveCampaign(true)}>{campaignBusy?'Sending…':'Review & Submit'}</Btn></>}
<Btn kind="ghost" disabled={campaignBusy} onClick={()=>go('/my-campaigns')}>Cancel</Btn></div></Panel>
<Panel className="sticky"><h3>Before you submit</h3>{['Add a clear campaign title, summary and story','Choose a relevant cover image','Set a goal and closing date','Admin approval is required to publish'].map(x=><p className="flex" key={x}><Check size={16} color="green"/>{x}</p>)}</Panel></div></>;
}
