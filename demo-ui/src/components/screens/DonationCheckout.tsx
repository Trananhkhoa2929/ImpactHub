"use client";
import Image from "next/image";
import { ChevronLeft, Check, Heart, ShieldCheck, Wallet } from "lucide-react";
import { money } from "@/lib/data";
import { Btn, Panel, Field, Textarea } from "@/components/ui/Primitives";
import { artwork, pct } from "@/lib/presentation";
import { useImpact } from "@/components/state/context";
import { DonationCelebration } from "@/components/ui/DonationCelebration";
import * as m from "motion/react-m";
import { AnimatePresence } from "motion/react";

export default function DonationCheckout(){
  const {balance,amount,setAmount,donationStep,setDonationStep,donationMessage,setDonationMessage,anonymous,setAnonymous,flash,go,current,progress,donate,auth,busy}=useImpact();
  const valid=Number.isFinite(amount)&&Number.isInteger(amount)&&amount>=10000&&amount<=balance;
  const complete=donationStep===3;
  const titles=["How much would you like to give?","Your demo wallet","One last look","Thank you for giving."];
  return <>
    <button className="textlink" onClick={()=>go("/campaigns/"+current.id)}><ChevronLeft size={16}/> Back to campaign</button>
    <div className="stepper" aria-label="Donation steps">{["Amount","Wallet","Confirm"].map((x,i)=><div key={x} className={"step"+(donationStep>=i?" on":"")} aria-current={donationStep===i?"step":undefined}><span>{donationStep>i?<Check size={15}/>:i+1}</span>{x}</div>)}</div>
    <div className="columns">
      <AnimatePresence mode="wait" initial={false}>
        <m.div key={donationStep} initial={{opacity:.8,y:7}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-5}} transition={{duration:.2}}>
          <Panel>
            <h1>{titles[donationStep]}</h1>
            {donationStep===0?<><p className="checkout-step-copy">Choose what feels right for you. This is a simulated donation, so no real money is involved.</p>
              <div className="amount-grid">{[50000,100000,200000,500000,1000000,2000000].map(a=><button type="button" key={a} className={amount===a?"selected":""} aria-pressed={amount===a} onClick={()=>setAmount(a)}>{money(a)}</button>)}</div>
              <Field label="Or enter another amount (VND)" type="number" value={amount===0?"":String(amount)} onChange={x=>setAmount(Number(x))} hint="Minimum: 10,000 VND. Your demo balance is shown on this page."/>
              <details className="checkout-extra"><summary>Add a message of encouragement (optional)</summary><Textarea label="Message to the organizer" value={donationMessage} onChange={setDonationMessage} placeholder="A few kind words can go a long way."/></details>
              <label className="checkline"><input type="checkbox" checked={anonymous} onChange={e=>setAnonymous(e.target.checked)}/><span><strong>Give anonymously</strong><small className="block muted">Keep your name off the public supporter list.</small></span></label>
              <div className="checkout-actions"><Btn disabled={!Number.isFinite(amount)||amount<10000||!Number.isInteger(amount)} onClick={()=>setDonationStep(1)}>Continue</Btn></div>
            </>:donationStep===1?<><p className="checkout-step-copy">Here is what your contribution will look like in your wallet.</p><div className="wallet-card"><Wallet size={26}/><span>Available demo balance</span><strong>{money(balance)}</strong></div><div className="summary-line"><span>Your contribution</span><strong>{money(amount)}</strong></div><div className="summary-line"><span>Remaining balance</span><strong>{money(balance-amount)}</strong></div>{!valid&&<p className="alert">Your wallet does not have enough for this amount. Choose a smaller contribution.</p>}<div className="checkout-actions"><Btn kind="ghost" onClick={()=>setDonationStep(0)}>Back</Btn><Btn disabled={!valid} onClick={()=>setDonationStep(2)}>Continue</Btn></div>
            </>:donationStep===2?<><p className="checkout-step-copy">Please check the details before confirming. No actual payment will be made.</p><div className="summary-line"><span>Campaign</span><strong>{current.title}</strong></div><div className="summary-line"><span>Contribution</span><strong>{money(amount)}</strong></div><div className="summary-line"><span>Payment method</span><strong>Demo wallet</strong></div><div className="summary-line"><span>Public name</span><strong>{anonymous?"Anonymous":"Your profile name"}</strong></div><div className="checkout-actions"><Btn kind="ghost" onClick={()=>setDonationStep(1)}>Back</Btn><Btn disabled={busy||!valid||current.status!=="Approved"} onClick={()=>{if(!valid)return flash("Please check your donation amount.");if(auth())donate()}}>Confirm donation</Btn></div>
            </>:<div className="checkout-success"><DonationCelebration/><ShieldCheck size={44} className="text-primary"/><h2>Thank you for making a difference!</h2><p>Your simulated contribution of <strong>{money(amount)}</strong> has been recorded. You can revisit it in your donation history.</p><div className="checkout-actions"><Btn onClick={()=>go("/donations")}>View donation history</Btn><Btn kind="ghost" onClick={()=>go("/campaigns/"+current.id)}>Back to campaign</Btn></div></div>}
          </Panel>
        </m.div>
      </AnimatePresence>
      <Panel className="sticky">
        <div className="checkout-campaign-preview"><Image src={current.image||artwork(current)} alt={current.image?current.title:"Illustrative campaign photo"} width={560} height={330} sizes="(max-width:850px) 100vw, 35vw" unoptimized={!!current.image}/><div><span className="eyebrow">{current.category}</span><h3>{current.title}</h3><p className="muted small">By {current.organizer}</p></div></div>
        {progress(current)}<p className="muted small mt-3">{pct(current)}% of {money(current.goal)} goal</p>
        <div className="summary-line"><span>{complete?"Contribution recorded":"Your contribution"}</span><strong>{money(amount)}</strong></div>
        <div className="summary-line"><span>{complete?"Remaining wallet balance":"Current wallet balance"}</span><strong>{money(balance)}</strong></div>
        {!complete&&<div className="summary-line"><span>Balance after giving</span><strong>{money(balance-amount)}</strong></div>}
        <p className="funding-demo-note"><Heart size={14} className="inline"/> Demo only. No real funds will be transferred.</p>
      </Panel>
    </div>
  </>;
}
