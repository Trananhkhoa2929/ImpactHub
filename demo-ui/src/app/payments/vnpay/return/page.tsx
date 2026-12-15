'use client';
import {useEffect,useState} from 'react';
import {api} from '@/rebuild/api';
import {Card,Action,Heading} from '@/rebuild/primitives';
type Session={id:string;status:string;campaignId:string;failureReason:string|null};
export default function Page(){
 const [result,setResult]=useState<Session|null>(null),[error,setError]=useState('');
 useEffect(()=>{let cancelled=false;let timer:ReturnType<typeof setTimeout>;const id=sessionStorage.getItem('impacthub-sandbox-id')||new URLSearchParams(window.location.search).get('vnp_TxnRef');if(!id)return;let tries=0;async function poll(){try{const data=await api<Session>('/donations/sandbox/'+id);if(cancelled)return;setResult(data);if(data.status==='PENDING'&&++tries<30)timer=setTimeout(poll,2000);else if(data.status!=='PENDING')sessionStorage.removeItem('impacthub-sandbox-id');}catch(e){if(!cancelled)setError(e instanceof Error?e.message:'Unable to verify payment.')}}void poll();return()=>{cancelled=true;clearTimeout(timer)}},[]);
 return <div className="rb-container rb-section"><Heading title="Payment result"/><Card className="rb-stack"><p>{error||(!result?'Waiting for verified payment status...':result.status==='SUCCESS'?'Sandbox contribution recorded.':result.status==='FAILED'?'Sandbox payment failed: '+(result.failureReason||'Payment not completed'):'Awaiting signed gateway confirmation.')}</p><Action href="/donations" tone="blue">Donation history</Action><Action href={result?'/campaigns/'+result.campaignId:'/campaigns'}>Back to campaign</Action></Card></div>;
}
