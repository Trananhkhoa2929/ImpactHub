"use client";
import {Plus,Search} from 'lucide-react';
import {money} from '@/lib/data';
import type {Campaign,CampaignStatus} from '@/lib/data';
import {STATUS_LABEL} from '@/lib/api';
import {Btn,Panel} from '@/components/ui/Primitives';
import {ActionsMenu} from "@/components/ui/ExperienceControls";
import {useImpact} from "@/components/state/context";

// SCR-01_UC-11_My_Campaigns: the organizer's campaigns with the actions their status allows (BR-09, UC-11 step 4).
export default function MyCampaigns(){
const {data,setModal,search,status,setSearch,setStatus,setSelectedCampaign,go,ownCampaigns,statCards,progress,openCampaignEdit,resetCampaignForm,submitCampaign}=useImpact();
const mine=data.mine;
const count=(s:CampaignStatus)=>ownCampaigns.filter(c=>c.apiStatus===s).length;
const actions=(c:Campaign)=>{
  const s=c.apiStatus;const items:{label:string;onSelect:()=>void;danger?:boolean}[]=[];
  if(s==='DRAFT'||s==='REJECTED'||s==='ACTIVE')items.push({label:'Edit campaign',onSelect:()=>openCampaignEdit(c)});
  if(s==='DRAFT')items.push({label:'Submit for review',onSelect:()=>submitCampaign(c)});
  if(s==='ACTIVE')items.push({label:'Close campaign',danger:true,onSelect:()=>{setSelectedCampaign(c.id);setModal('close-campaign')}});
  return items;
};
const shown=ownCampaigns.filter(c=>(status==='All'||c.apiStatus===status)&&c.title.toLowerCase().includes(search.toLowerCase()));
return <><div className="eyebrow">ORGANIZER WORKSPACE</div><div className="page-heading between"><div><h1>My Campaigns</h1><p>Create, track and manage your fundraising campaigns in one place.</p></div><Btn onClick={()=>{resetCampaignForm();go('/campaigns/create')}}><Plus size={16}/> Create Campaign</Btn></div>
{statCards([{label:'TOTAL CAMPAIGNS',value:String(ownCampaigns.length).padStart(2,'0'),detail:'Across all statuses'},{label:'ACTIVE CAMPAIGNS',value:String(count('ACTIVE')).padStart(2,'0'),detail:'Public and fundraising'},{label:'PENDING APPROVAL',value:String(count('PENDING_APPROVAL')).padStart(2,'0'),detail:'Awaiting admin review'},{label:'TOTAL RAISED',value:money(ownCampaigns.reduce((a,c)=>a+c.raised,0)),detail:'Demo donations received'}])}
<Panel><h2>Campaign overview</h2><p className="muted">Manage your drafts, submissions and approved campaigns.</p>
<div className="filter-row"><label className="searchbox"><Search size={18}/><input placeholder="Search campaigns by name..." value={search} onChange={e=>setSearch(e.target.value)}/></label><select aria-label="Filter by status" value={status} onChange={e=>setStatus(e.target.value)}><option value="All">All campaigns</option>{(Object.keys(STATUS_LABEL) as CampaignStatus[]).map(s=><option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></div>
{mine.loading&&<p className="muted">Loading your campaigns…</p>}
{mine.error&&<p className="status-note" role="alert">{mine.error.message} <button className="textlink" onClick={data.reload}>Try again</button></p>}
{!mine.loading&&!mine.error&&ownCampaigns.length===0&&<p className="muted">You have no campaigns yet. Create one to get started.</p>}
<div className="table-wrap"><table><thead><tr><th>CAMPAIGN</th><th>FUNDRAISING PROGRESS</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>{shown.map(c=><tr key={c.id}><td><strong>{c.title}</strong>{c.deadline&&<small className="block muted">Ends {c.deadline}</small>}{c.apiStatus==='REJECTED'&&c.rejectionReason&&<small className="block status-note" role="note"><strong>Reason for rejection:</strong> {c.rejectionReason}</small>}</td><td className="mobile-progress">{money(c.raised)} / {c.goal?money(c.goal):'–'}{progress(c)}</td><td data-label="Status"><span className="pill" data-status={c.status}>{c.apiStatus?STATUS_LABEL[c.apiStatus]:c.status}</span></td><td><div className="flex"><button className="textlink" onClick={()=>go('/campaigns/'+c.id)}>{c.apiStatus==='ACTIVE'||c.apiStatus==='CLOSED'?'View':'Preview'}</button>{actions(c).length>0&&<ActionsMenu label={'Actions for '+c.title} items={actions(c)}/>}</div></td></tr>)}</tbody></table></div>
<p className="muted small">Campaigns must be approved by an administrator before they become public.</p></Panel></>;
}
