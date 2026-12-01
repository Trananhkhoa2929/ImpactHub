"use client";
import {money} from '@/lib/data';
import {Btn,Panel} from '@/components/ui/Primitives';
import {useImpact} from "@/components/state/context";
export default function DonationHistory(){
const {campaigns,donations,go,statCards}=useImpact();
return <><div className="page-heading"><h1>My donations</h1><p>Every donation you have made from your demo wallet.</p></div>{statCards([{label:'TOTAL DONATED',value:money(donations.reduce((a,d)=>a+d.amount,0)),detail:'Successful donations only'},{label:'CAMPAIGNS SUPPORTED',value:String(new Set(donations.map(d=>d.campaign)).size),detail:'Since 08/2026'}])}<Panel><div className="between"><div><h2>Donations</h2><p className="muted">All deducted from your demo wallet</p></div><Btn kind="ghost" onClick={()=>go('/campaigns')}>Explore campaigns</Btn></div><div className="table-wrap"><table><thead><tr><th>DATE</th><th>CAMPAIGN</th><th>AMOUNT</th><th>METHOD</th><th>STATUS</th><th>DETAILS</th></tr></thead><tbody>{donations.map(d=><tr key={d.id}><td data-label="Date">{d.date}</td><td><strong>{campaigns.find(c=>c.id===d.campaign)?.title||"Archived campaign"}</strong></td><td data-label="Amount"><strong>{money(d.amount)}</strong></td><td data-label="Method">Demo wallet</td><td data-label="Status"><span className="pill" data-status="Successful">Successful</span></td><td><button className="textlink" onClick={()=>go('/campaigns/'+d.campaign)}>View</button></td></tr>)}</tbody></table></div><p className="muted small">Showing {donations.length} of {donations.length} donations</p></Panel></>;
}
