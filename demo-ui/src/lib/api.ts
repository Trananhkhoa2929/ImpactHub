import type {Campaign, Post, Donation, Member} from './data';

export type Account = Member & {loggedIn:boolean;bio:string};
export type Bootstrap = {
  account:Account|null; campaigns:Campaign[]; posts:Post[];
  members:Member[]; donations:Donation[]; balance:number; likes:number[];
};
export class ApiError extends Error {
  constructor(message:string,public status:number){super(message)}
}
export async function api<T>(path:string,method="GET",body?:unknown):Promise<T>{
  const response=await fetch('/api'+path,{
    method,credentials:'same-origin',cache:'no-store',
    ...(method==="GET"?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(body??{})})
  });
  const data=await response.json().catch(()=>null);
  if(!response.ok||!data)throw new ApiError(data?.message||'Could not reach ImpactHub. Check that the API is running.',response.status);
  return data as T;
}
