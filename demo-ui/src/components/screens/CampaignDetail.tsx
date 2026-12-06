"use client";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import Image from "next/image";
import { ChevronLeft, Heart, Share2, ShieldCheck, Users } from "lucide-react";
import { money } from "@/lib/data";
import { Btn, Panel } from "@/components/ui/Primitives";
import { artwork, BLUR, pct } from "@/lib/presentation";
import { useImpact } from "@/components/state/context";

export default function CampaignDetail() {
  const {setModal,tab,setTab,setSelectedCampaign,setDonationStep,go,auth,current,progress,donations}=useImpact();
  const localDonations=donations.filter(d=>d.campaign===current.id);
  const section=tab.startsWith("Updates")?"Updates":tab==="Donors"?"Donors":"Story";
  const isApproved=current.status==="Approved";
  return (
    <>
      <button className="textlink mb-6" onClick={()=>go("/campaigns")}><ChevronLeft size={16}/> All campaigns</button>
      <div className="page-heading campaign-detail-header">
        <div className="eyebrow">{current.category}</div>
        <h1>{current.title}</h1>{current.reviewReason&&<p className="muted">Review note: {current.reviewReason}</p>}
        <div className="flex author-line">
          <span>Organized by <strong>{current.organizer}</strong></span>
          {isApproved?<span className="campaign-status"><ShieldCheck size={16}/> Approved by administrator</span>:<span className="pill" data-status={current.status}>{current.status}</span>}
        </div>
      </div>
      <div className="columns detail-columns">
        <div className="min-w-0">
          <div className="detail-cover">
            <Image className="cover-upload" src={current.image||artwork(current)} alt={current.image?current.title:current.category+" - illustrative photograph"} width={1100} height={680} sizes="(max-width:850px) 100vw, 60vw" placeholder="blur" blurDataURL={BLUR} unoptimized={!!current.image} priority/>
            {!current.image&&<span className="image-note">Illustrative photo</span>}
          </div>
          <div className="tabs" role="group" aria-label="Campaign information">
            {["Story","Updates","Donors"].map(t=><button key={t} aria-pressed={section===t} className={section===t?"active":""} onClick={()=>setTab(t)}>{section===t&&<m.span layoutId="detail-tab" className="tab-indicator"/>}{t}</button>)}
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <m.div key={section} initial={{opacity:.8,y:6}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-4}} transition={{duration:.18}}>
              <Panel className="story-section">
                {section==="Story"?<><h2>The story behind this fundraiser</h2><p className="longtext">{current.story||"The organizer has not added a story yet."}</p></>:section==="Updates"?<><h2>Follow the journey</h2><p className="longtext">There are no organizer updates recorded in this demo yet. You can still see the funding progress and contribution history.</p><Btn kind="outline" onClick={()=>go("/campaigns/"+current.id+"/progress")}>See funding progress</Btn></>:<><h2>People who have given</h2><p className="longtext">This sample campaign has {current.donors.toLocaleString("en-US")} supporters. Below are the contributions recorded for your account.</p>{localDonations.length?<div className="local-donation-list">{localDonations.map(d=><div className="summary-line" key={d.id}><span>{d.anonymous?"Anonymous supporter":"Demo contribution"}<small className="block muted">{d.date}</small></span><strong>{money(d.amount)}</strong></div>)}</div>:<p className="muted">No local contributions yet.</p>}</>}
              </Panel>
            </m.div>
          </AnimatePresence>
        </div>
        <Panel className="sticky campaign-funding-panel">
          <span className="eyebrow">Fundraising progress</span>
          <p className="funding-total">{money(current.raised)}</p>
          <p className="funding-panel-goal">raised towards {money(current.goal)}</p>
          {progress(current,true)}
          <div className="between"><strong>{pct(current)}% funded</strong><span className="muted">{current.days} days left</span></div>
          <div className="funding-supporters"><Users size={19}/><span>{current.donors.toLocaleString("en-US")} supporters</span></div>
          <Btn disabled={!isApproved} onClick={()=>{if(auth()){setDonationStep(0);go("/campaigns/"+current.id+"/donate")}}}><Heart size={17}/> Donate now</Btn>
          <div className="funding-secondary-actions">
            <button className="textlink" onClick={()=>{setSelectedCampaign(current.id);setModal("share")}}><Share2 size={15}/> Share</button>
            <button className="textlink" onClick={()=>go("/campaigns/"+current.id+"/progress")}>View full progress</button>
          </div>
          <p className="funding-demo-note">This is a student-project fundraiser. The administrator review and demo contributions are stored by the API. No real payment or identity verification is provided.</p>
        </Panel>
      </div>
    </>
  );
}
