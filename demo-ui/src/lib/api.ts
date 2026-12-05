"use client";
import type {Campaign,CampaignStatus} from '@/lib/data';

// REST client for the ImpactHub API (CT-API). Routes follow PA3 §4.2.
export const API_URL=(process.env.NEXT_PUBLIC_API_URL||'http://localhost:3000').replace(/\/$/,'');
const TOKEN_KEY='impact-token';

export type ApiCampaign={id:string;organizerId:string;organizerName:string;title:string;summary:string|null;story:string|null;coverImageUrl:string|null;goalAmount:number|null;deadline:string|null;amountRaised:number;progressPercent:number;status:CampaignStatus;rejectionReason:string|null;createdAt:string;updatedAt:string;closedAt:string|null};
export type CampaignReviewEntry={id:string;decision:'APPROVED'|'REJECTED';comment:string|null;decidedAt:string;adminName:string};
export type Page<T>={items:T[];total:number;page:number;pageSize:number};
export type LoginResult={token:string;user:{id:string;email:string;fullName:string;roles:string[]}};

export class ApiError extends Error{
  constructor(public status:number,message:string,public fields:Record<string,string>={},public code?:string){super(message)}
}

export function getToken(){try{return localStorage.getItem(TOKEN_KEY)}catch{return null}}
export function setToken(token:string|null){try{if(token)localStorage.setItem(TOKEN_KEY,token);else localStorage.removeItem(TOKEN_KEY)}catch{}}

export async function request<T>(method:string,route:string,body?:FormData|object):Promise<T>{
  const headers:Record<string,string>={};
  const token=getToken();
  if(token)headers.Authorization='Bearer '+token;
  let payload:BodyInit|undefined;
  if(body instanceof FormData)payload=body;
  else if(body){headers['Content-Type']='application/json';payload=JSON.stringify(body)}
  let res:Response;
  try{res=await fetch(API_URL+'/api'+route,{method,headers,body:payload})}
  catch{throw new ApiError(0,'The ImpactHub server cannot be reached. Check your connection and try again.')}
  const text=await res.text();
  let data:unknown=null;
  try{data=text?JSON.parse(text):null}catch{data=null}
  if(!res.ok){
    const err=(data||{}) as {message?:string;fields?:Record<string,string>;code?:string};
    if(res.status===401)setToken(null);
    throw new ApiError(res.status,err.message||'Something went wrong. Try again.',err.fields||{},err.code);
  }
  return data as T;
}

export type CampaignForm={title:string;summary:string;story:string;goalAmount:string;deadline:string;cover:File|null};
const toForm=(f:Partial<CampaignForm>&{submit?:boolean;expectedStatus?:string})=>{
  const form=new FormData();
  for(const key of ['title','summary','story','goalAmount','deadline'] as const){if(f[key]!==undefined)form.append(key,f[key] as string)}
  if(f.cover)form.append('cover',f.cover);
  if(f.submit!==undefined)form.append('submit',String(f.submit));
  if(f.expectedStatus)form.append('expectedStatus',f.expectedStatus);
  return form;
};

export const api={
  login:(email:string,password:string)=>request<LoginResult>('POST','/auth/login',{email,password}),
  listPublic:()=>request<Page<ApiCampaign>>('GET','/campaigns?pageSize=50'),
  getCampaign:(id:string)=>request<ApiCampaign>('GET','/campaigns/'+encodeURIComponent(id)),
  listMine:()=>request<ApiCampaign[]>('GET','/my/campaigns'),
  create:(f:CampaignForm,submit:boolean)=>request<ApiCampaign>('POST','/campaigns',toForm({...f,submit})),
  update:(id:string,f:CampaignForm,expectedStatus:string)=>request<ApiCampaign>('PATCH','/campaigns/'+encodeURIComponent(id),toForm({...f,expectedStatus})),
  submit:(id:string,expectedStatus:string)=>request<ApiCampaign>('POST','/campaigns/'+encodeURIComponent(id)+'/submit',{expectedStatus}),
  close:(id:string,expectedStatus:string)=>request<ApiCampaign>('POST','/campaigns/'+encodeURIComponent(id)+'/close',{expectedStatus}),
  listPending:()=>request<Page<ApiCampaign>>('GET','/admin/campaigns/pending?pageSize=50'),
  getForReview:(id:string)=>request<ApiCampaign&{reviews:CampaignReviewEntry[]}>('GET','/admin/campaigns/'+encodeURIComponent(id)),
  decide:(id:string,decision:'APPROVED'|'REJECTED',reason:string)=>request<ApiCampaign>('POST','/admin/campaigns/'+encodeURIComponent(id)+'/decision',{decision,reason}),
};

// Status names of BR-09 as shown to users; `pill` keeps the existing CSS keys of the design.
export const STATUS_LABEL:Record<CampaignStatus,string>={DRAFT:'Draft',PENDING_APPROVAL:'Pending Approval',ACTIVE:'Approved/Active',REJECTED:'Rejected',CLOSED:'Closed'};
const PILL:Record<CampaignStatus,string>={DRAFT:'Draft',PENDING_APPROVAL:'Pending',ACTIVE:'Approved',REJECTED:'Rejected',CLOSED:'Closed'};

/** Days from today (Vietnam date) to the deadline day, counting the deadline day itself; 0 when it has passed. */
export function daysLeft(deadline:string|null|undefined){
  if(!deadline)return 0;
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
  const diff=(Date.parse(deadline+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/86400000;
  return Math.max(0,diff+1);
}

/** Maps an API campaign to the view model of the existing screens. */
export function toCampaign(c:ApiCampaign):Campaign{
  return {id:c.id,title:c.title,organizer:c.organizerName,category:'',raised:c.amountRaised,goal:c.goalAmount||0,donors:0,days:daysLeft(c.deadline),status:PILL[c.status],story:c.story||'',image:c.coverImageUrl||undefined,summary:c.summary||'',deadline:c.deadline||'',apiStatus:c.status,rejectionReason:c.rejectionReason,updatedAt:c.updatedAt};
}

export const isUuid=(value:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
