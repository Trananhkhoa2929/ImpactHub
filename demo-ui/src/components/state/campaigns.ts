"use client";
import {useCallback,useEffect,useState} from 'react';
import type {Campaign} from '@/lib/data';
import {api,ApiError,isUuid,toCampaign,type CampaignReviewEntry} from '@/lib/api';

export type Load<T>={data:T;loading:boolean;error:ApiError|null};
const initial=<T,>(data:T):Load<T>=>({data,loading:false,error:null});

/** Loads the campaign data that the current route needs from the API (Campaign and Campaign Review modules). */
export function useCampaignData(path:string){
  const [version,setVersion]=useState(0);
  const reload=useCallback(()=>setVersion(v=>v+1),[]);
  const [publicList,setPublicList]=useState<Load<Campaign[]>>(initial([]));
  const [mine,setMine]=useState<Load<Campaign[]>>(initial([]));
  const [pending,setPending]=useState<Load<Campaign[]>>(initial([]));
  const [detail,setDetail]=useState<Load<Campaign|null>>(initial(null));
  const [review,setReview]=useState<Load<{campaign:Campaign;reviews:CampaignReviewEntry[]}|null>>(initial(null));

  const publicRoute=path==='/'||path==='/campaigns';
  const detailId=path.match(/^\/campaigns\/([^/]+)/)?.[1]||'';
  const reviewId=path.match(/^\/admin\/campaigns\/([^/]+)/)?.[1]||'';

  useEffect(()=>{
    let live=true;
    const run=<T,>(set:(l:Load<T>)=>void,fallback:T,load:()=>Promise<T>)=>{
      set({data:fallback,loading:true,error:null});
      load().then(data=>{if(live)set({data,loading:false,error:null})}).catch((error:ApiError)=>{if(live)set({data:fallback,loading:false,error})});
    };
    if(publicRoute)run(setPublicList,[],()=>api.listPublic().then(p=>p.items.map(toCampaign)));
    if(path==='/my-campaigns')run(setMine,[],()=>api.listMine().then(list=>list.map(toCampaign)));
    if(path==='/admin/campaigns')run(setPending,[],()=>api.listPending().then(p=>p.items.map(toCampaign)));
    if(isUuid(detailId))run(setDetail,null,()=>api.getCampaign(detailId).then(toCampaign));
    if(isUuid(reviewId))run(setReview,null,()=>api.getForReview(reviewId).then(r=>({campaign:toCampaign(r),reviews:r.reviews})));
    return ()=>{live=false};
  },[path,publicRoute,detailId,reviewId,version]);

  return {publicList,mine,pending,detail,review,reload,detailId,reviewId};
}
