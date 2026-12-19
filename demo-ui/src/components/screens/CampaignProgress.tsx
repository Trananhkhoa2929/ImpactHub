"use client";
import {ChevronLeft, Heart, Info, ReceiptText} from "lucide-react";
import {money} from "@/lib/data";
import {Btn,Panel} from "@/components/ui/Primitives";
import {pct} from "@/lib/presentation";
import {useImpact} from "@/components/state/context";

export default function CampaignProgress(){
  const {go,current,statCards,progress,donations,auth,setDonationStep}=useImpact();
  const contributions=donations.filter(d=>d.campaign===current.id);
  const localTotal=contributions.reduce((sum,d)=>sum+d.amount,0);
  const recent=contributions.slice(0,7).reverse();
  const largest=Math.max(1,...recent.map(d=>d.amount));
  return <>
    <button className="textlink mb-6" onClick={()=>go("/campaigns/"+current.id)}><ChevronLeft size={16}/> Back to campaign</button>
    <div className="page-heading between"><div><div className="eyebrow">Follow the journey</div><h1>Where your support goes.</h1><p>{current.title}</p></div><Btn disabled={current.status!=="Approved"} onClick={()=>{if(auth()){setDonationStep(0);go("/campaigns/"+current.id+"/donate")}}}><Heart size={16}/> Donate now</Btn></div>
    <p className="transparency-note"><Info size={17}/> Sample fundraiser. Totals include seeded demo amounts; local contributions are listed separately below.</p>
    {statCards([{label:"Raised so far",value:money(current.raised),detail:"of "+money(current.goal)+" goal"},{label:"Supporters",value:String(current.donors),detail:"Demo supporter total"},{label:"Days remaining",value:String(current.days),detail:"Sample closing date"}])}
    <Panel><h2>Getting closer to the goal</h2><div className="between"><span className="muted">Funding progress</span><strong>{pct(current)}%</strong></div>{progress(current,true)}<div className="between muted small"><span>{money(0)}</span><span>{money(current.goal)} goal</span></div></Panel>
    <Panel><h2>Recent demo contributions</h2><p className="muted">Up to seven contributions recorded in this browser, scaled to the largest amount.</p>{recent.length?<div className="human-contribution-chart">{recent.map((d,i)=><div className="contribution-bar-row" key={d.id}><span>#{i+1}</span><div className="contribution-bar"><i style={{width:(100*d.amount/largest)+"%"}}/></div><strong>{money(d.amount)}</strong></div>)}</div>:<p className="muted small">The chart will appear after a contribution is recorded.</p>}</Panel>
    <div className="columns progress-columns">
      <Panel><h2>Contributions recorded here</h2><p className="muted">{money(localTotal)} across {contributions.length} entries in this browser.</p>
        {contributions.length?<div className="local-donation-list">{contributions.map(d=><div className="summary-line" key={d.id}><div><strong>{d.anonymous?"Anonymous contribution":"Demo contribution"}</strong><small className="block muted">{d.date}</small>{d.message&&<p className="muted small">{d.message}</p>}</div><strong>{money(d.amount)}</strong></div>)}</div>:<div className="human-empty"><Heart size={26}/><h3>Be part of the story.</h3><p>No contributions have been recorded for this campaign in your browser yet.</p></div>}
      </Panel>
      <Panel><h2>Updates & expenses</h2><div className="transparency-empty"><ReceiptText size={25}/><h3>Nothing to report yet</h3><p className="muted">No organizer updates or expense documents are available in this frontend demo. This does not indicate a real campaign&apos;s financial status.</p></div><button className="textlink" onClick={()=>go("/campaigns/"+current.id)}>Read the campaign story</button></Panel>
    </div>
  </>;
}
