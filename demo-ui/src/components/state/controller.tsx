"use client";
import {useMemo,useState,useEffect,useCallback,useRef} from 'react';
import {useQueryStates,parseAsString,parseAsBoolean} from 'nuqs';
import * as m from 'motion/react-m';
import {api,ApiError,type Account,type Bootstrap} from '@/lib/api';
import {useRouter,usePathname} from 'next/navigation';
import Image from 'next/image';
import {Campaign,Post,Member,money} from '@/lib/data';
import {Btn,Panel} from '@/components/ui/Primitives';
import {artwork,BLUR,pct,avatar} from '@/lib/presentation';
import {AnimatedNumber} from '@/components/ui/AnimatedNumber';
const guest:Account={id:0,loggedIn:false,name:"Guest",email:"",role:"Guest",bio:""};
const emptyCampaign:Campaign={id:0,title:"",organizer:"",category:"Education",raised:0,goal:10000,donors:0,days:0,status:"Draft",story:""};
const emptyPost:Post={id:0,title:"",body:"",author:"",date:"",reactions:0,comments:[]};
const emptyMember:Member={id:0,name:"",email:"",role:"Donor"};
const emptyData:Bootstrap={account:null,campaigns:[],posts:[],members:[],donations:[],balance:0,likes:[]};
type Modal=''|'login'|'register'|'share'|'report'|'edit-post'|'delete-post'|'close-campaign'|'change-role';
export function useImpactController(){
const router=useRouter();
const pathname=usePathname();
const path=pathname||'/campaigns';
const [data,setData]=useState<Bootstrap>(emptyData);
const [ready,setReady]=useState(false);
const [loadError,setLoadError]=useState("");
const [busy,setBusy]=useState(false);
const busyRef=useRef(false);
const refreshSeq=useRef(0);
const donationRequest=useRef<string|null>(null);
const account=data.account||guest;
const {campaigns,posts,donations,members,balance,likes}=data;
const refresh=useCallback(async()=>{
 const seq=++refreshSeq.current;
 try {
  const next=await api<Bootstrap>("/bootstrap");
  if(seq===refreshSeq.current){setData(next);setReady(true);setLoadError("");}
  return true;
 } catch(error){
  if(seq===refreshSeq.current){setLoadError(error instanceof Error?error.message:"Could not load ImpactHub.");setReady(true);}
  return false;
 }
},[]);
useEffect(()=>{const timer=window.setTimeout(()=>void refresh(),0);return()=>window.clearTimeout(timer)},[path,refresh]);
const [modal,setModal]=useState<Modal>('');
const [notice,setNotice]=useState('');
const [menu,setMenu]=useState(false);
const [mobileNav,setMobileNav]=useState(false);
const [{q:search,category,status,sort,tab,more:expanded},setQuery]=useQueryStates({q:parseAsString.withDefault(''),category:parseAsString.withDefault('All'),status:parseAsString.withDefault('All'),sort:parseAsString.withDefault('Most urgent'),tab:parseAsString.withDefault('Story'),more:parseAsBoolean.withDefault(false)},{history:'push',shallow:true});
const setSearch=(q:string)=>void setQuery({q,more:false});
const setCategory=(category:string)=>void setQuery({category,more:false});
const setStatus=(status:string)=>void setQuery({status});
const setSort=(sort:string)=>void setQuery({sort,more:false});
const setTab=(tab:string)=>void setQuery({tab});
const setExpanded=(more:boolean)=>void setQuery({more});
const [selectedCampaign,setSelectedCampaign]=useState(1);
const [selectedPost,setSelectedPost]=useState(1);
const [selectedMember,setSelectedMember]=useState(1);
const [role,setRole]=useState('Donor');
const [decision,setDecision]=useState('Approved');
const [reason,setReason]=useState('');
const [reportReason,setReportReason]=useState('Spam / advertising');
const reportReasons=Object.fromEntries(posts.map(p=>[p.id,p.reportReason||"Community report"]));
const [reportDetails,setReportDetails]=useState('');
const [postTitle,setPostTitle]=useState('');
const [postBody,setPostBody]=useState('');
const [postImage,setPostImage]=useState('');
const [comment,setComment]=useState('');
const [amount,setAmount]=useState(100000);
const [donationStep,setDonationStepState]=useState(0); const setDonationStep=(step:number)=>{if(step===0)donationRequest.current=null;setDonationStepState(step)};
const [donationMessage,setDonationMessage]=useState('');
const [anonymous,setAnonymous]=useState(false);
const [campaignImage,setCampaignImage]=useState('');
const [campaignTitle,setCampaignTitle]=useState('');
const [campaignSummary,setCampaignSummary]=useState('');
const [campaignStory,setCampaignStory]=useState('');
const [campaignGoal,setCampaignGoal]=useState('50000000');
const [campaignEnd,setCampaignEnd]=useState('');
const [campaignCategory,setCampaignCategory]=useState('Education');
const [editingCampaign,setEditingCampaign]=useState<number|null>(null);
const [authName,setAuthName]=useState('');
const [authEmail,setAuthEmail]=useState('');
const [authPass,setAuthPass]=useState('');
const [authConfirm,setAuthConfirm]=useState('');
const [authTerms,setAuthTerms]=useState(false);
const authScreen=path==='/login'||path==='/register';
const adminScreen=path.startsWith('/admin/');
const flash=(msg:string)=>{setNotice(msg);window.setTimeout(()=>setNotice(''),3500)};
const loadImage=(file:File|null,apply:(s:string)=>void)=>{if(!file)return;if(!['image/png','image/jpeg','image/webp'].includes(file.type))return flash('Choose a PNG, JPEG or WebP image.');if(file.size>2000000)return flash('Please select an image smaller than 2 MB.');const reader=new FileReader();reader.onload=()=>{apply(String(reader.result||''));flash('Image attached successfully.')};reader.readAsDataURL(file)};
const go=(url:string)=>{setModal('');setMenu(false);setMobileNav(false);router.push(url);};
const auth=()=>{if(!account.loggedIn){setModal('login');return false}return true};
const detailId=Number(path.split('/').find(segment=>/^\d+$/.test(segment)))||0;
const current=campaigns.find(c=>c.id===detailId)||emptyCampaign;
const post=posts.find(p=>p.id===detailId)||emptyPost;
const member=members.find(m=>m.id===detailId)||emptyMember;
const entityMissing=!!detailId&&((path.includes("/campaigns/")&&!current.id)||((path.startsWith("/community/")||path.startsWith("/admin/reports/")||path.startsWith("/admin/posts/"))&&!post.id)||(path.startsWith("/admin/users/")&&!member.id));
const canOrganize=account.loggedIn&&["Organizer","Admin"].includes(account.role);
const visibleCampaigns=useMemo(()=>campaigns.filter(c=>c.status==='Approved'&&(category==='All'||c.category===category)&&(c.title+' '+c.organizer).toLowerCase().includes(search.toLowerCase())).sort((a,b)=>sort==='Most urgent'?a.days-b.days:sort==='Most funded'?b.raised-a.raised:a.title.localeCompare(b.title)),[campaigns,search,category,sort]);
const visiblePosts=posts.filter(p=>p.status==="Approved"&&(p.title+' '+p.body+' '+p.author).toLowerCase().includes(search.toLowerCase()));
const ownPosts=posts.filter(p=>p.ownerId===account.id);
const ownCampaigns=campaigns.filter(c=>c.ownerId===account.id);
const statCards=(data:{label:string;value:string;detail:string}[])=> <div className="stats">{data.map(s=>{const digits=s.value.replace(/\D/g,'');const numeric=digits.length>0&&/^[\d.,\s₫đ?+-]+$/.test(s.value);const suffix=s.value.match(/[^\d.,\s+-]+$/)?.[0]||'';const width=digits.length>1&&digits.startsWith('0')?digits.length:0;const format=(value:number)=>`${width?String(Math.round(value)).padStart(width,'0'):new Intl.NumberFormat('vi-VN').format(Math.round(value))}${suffix?' '+suffix:''}`;return <Panel key={s.label}><div className="eyebrow">{s.label}</div><div className="metric">{numeric?<AnimatedNumber value={Number(digits)} format={format}/>:s.value}</div><div className="muted small">{s.detail}</div></Panel>})}</div>;
const progress=(c:Campaign,big=false)=>{const value=Math.max(0,Math.min(100,pct(c)));return <div className={'progress'+(big?' big':'')} role="progressbar" aria-label={`Campaign funding progress: ${value}%`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}><m.span initial={{width:`${value*.92}%`}} animate={{width:`${value}%`}} transition={{duration:.72,ease:[.22,1,.36,1]}}/></div>};
const card=(c:Campaign)=><m.article key={c.id} className="campaign-card" variants={{hidden:{opacity:.94,y:8},show:{opacity:1,y:0}}}><button type="button" className="cover campaign-photo-link" onClick={()=>go('/campaigns/'+c.id)} aria-label={'Read about '+c.title}><Image className="cover-upload" src={c.image||artwork(c)} alt={c.image?c.title:c.category+' - illustrative photo'} width={1000} height={650} sizes="(max-width:640px) 100vw, (max-width:850px) 50vw, (max-width:1200px) 42vw, 33vw" placeholder="blur" blurDataURL={BLUR} unoptimized={!!c.image}/>{!c.image&&<span className="image-note">Illustrative photo</span>}</button><div className="campaign-body"><span className="category-kicker">{c.category}</span><h3><button className="link-title text-left w-full" onClick={()=>go('/campaigns/'+c.id)}>{c.title}</button></h3><p className="muted campaign-organizer">By {c.organizer}</p><div className="between amounts"><strong>{money(c.raised)}</strong><span className="funding-percent">{pct(c)}%</span></div>{progress(c)}<p className="muted small campaign-supporters">{c.donors.toLocaleString('en-US')} supporters <span aria-hidden="true">&middot;</span> {c.days} days left</p><div className="campaign-card-actions"><Btn kind="ghost" onClick={()=>go('/campaigns/'+c.id)}>Read story</Btn><Btn kind="primary" onClick={()=>{if(auth()){setDonationStep(0);go('/campaigns/'+c.id+'/donate')}}}>Donate</Btn></div></div></m.article>;
const postCard=(p:Post)=><Panel className="post-card" key={p.id}><div className="author"><span className="avatar">{avatar(p.author)}</span><div><strong>{p.author}</strong><small>{p.date}</small></div></div><div className="post-preview-content"><div className="post-preview-copy"><h3><button className="link-title text-left w-full" onClick={()=>go('/community/'+p.id)}>{p.title}</button></h3><p>{p.body.split('\n')[0]}</p></div>{p.image&&<button type="button" className="post-thumbnail" onClick={()=>go('/community/'+p.id)} aria-label={'Read '+p.title}><Image src={p.image} alt="Photo attached to this community post" width={480} height={320} unoptimized/></button>}</div><div className="between post-preview-footer"><span className="muted small">{p.reactions} reactions &middot; {p.comments.length} comments</span><Btn kind="ghost" onClick={()=>go('/community/'+p.id)}>Read story</Btn></div></Panel>;
const close=()=>setModal('');
const runAction=async(work:()=>Promise<unknown>,message:string,onSuccess?:()=>void)=>{
 if(busyRef.current)return false;
 busyRef.current=true;setBusy(true);
 try{
  await work();
  const loaded=await refresh();
  flash(loaded?message:message+" Please reload to see the latest data.");
  onSuccess?.();
  return true;
 }catch(error){
  flash(error instanceof Error?error.message:"Something went wrong.");
  if(error instanceof ApiError&&[401,403,409].includes(error.status))void refresh();
  return false;
 }finally{busyRef.current=false;setBusy(false)}
};
const submitAuth=async(signup:boolean)=>{
 const payload=signup?{name:authName,email:authEmail,password:authPass,confirmPassword:authConfirm,terms:authTerms}:{email:authEmail,password:authPass};
 await runAction(()=>api("/auth/"+(signup?"register":"login"),"POST",payload),signup?"Welcome to the community!":"Good to see you again.",()=>{setAuthPass("");setAuthConfirm("");close();go("/campaigns")});
};
const logout=()=>runAction(()=>api("/auth/logout","POST"),"You are signed out.",()=>{setAuthPass("");go("/")});
const saveProfile=(name:string,email:string,bio:string)=>runAction(()=>api("/auth/me","PATCH",{name,email,bio}),"Profile updated.",()=>go("/profile"));
const addReaction=(id:number)=>{if(!auth())return;void runAction(()=>api("/posts/"+id+"/reaction","POST",{liked:!likes.includes(id)}),"Support updated.")};
const addComment=(id:number)=>{if(!auth())return;void runAction(()=>api("/posts/"+id+"/comments","POST",{body:comment}),"Thanks for joining the conversation.",()=>setComment(""))};
const publish=()=>{if(!auth())return;void runAction(()=>api("/posts","POST",{title:postTitle,body:postBody,image:postImage||null}),"Story submitted for approval. You can check its status below.",()=>{setPostTitle("");setPostBody("");setPostImage("");go("/community")})};
const editPost=()=>runAction(()=>api("/posts/"+selectedPost,"PATCH",{body:postBody}),"Story sent for review again.",close);
const deletePost=()=>runAction(()=>api("/posts/"+selectedPost,"DELETE"),"Story deleted.",()=>go("/community"));
const reportPost=()=>runAction(()=>api("/posts/"+selectedPost+"/report","POST",{reason:reportReason,details:reportDetails}),"Thanks for letting us know.",()=>{setReportDetails("");close()});
const reviewPost=(id:number,outcome:string,reviewReason:string)=>runAction(()=>api("/posts/"+id+"/review","POST",{decision:outcome,reason:reviewReason}),"Post "+outcome.toLowerCase()+".",()=>go("/admin/posts"));
const moderatePost=(id:number,action:string)=>runAction(()=>api("/posts/"+id+"/moderate","POST",{action}),"Moderation decision recorded.",()=>go("/admin/reports"));
const saveCampaign=(state:"Draft"|"Pending")=>{
 if(!auth())return;
 if(!canOrganize)return flash("An administrator must assign you the Organizer role first.");
 const payload={title:campaignTitle,summary:campaignSummary,story:campaignStory,goal:Number(campaignGoal),category:campaignCategory,endDate:campaignEnd,image:campaignImage||undefined,status:state};
 void runAction(()=>api("/campaigns"+(editingCampaign?"/"+editingCampaign:""),editingCampaign?"PATCH":"POST",payload),state==="Draft"?"Draft saved.":"Campaign submitted for approval.",()=>{resetCampaign();go("/my-campaigns")});
};
const resetCampaign=()=>{setEditingCampaign(null);setCampaignTitle("");setCampaignSummary("");setCampaignStory("");setCampaignGoal("50000000");setCampaignEnd("");setCampaignCategory("Education");setCampaignImage("")};
const openCampaignEdit=(c:Campaign)=>{setEditingCampaign(c.id);setCampaignTitle(c.title);setCampaignSummary(c.summary||"");setCampaignStory(c.story);setCampaignGoal(String(c.goal));setCampaignEnd(c.endDate||"");setCampaignCategory(c.category);setCampaignImage(c.image||"");go("/campaigns/create")};
const reviewCampaign=()=>runAction(()=>api("/campaigns/"+current.id+"/review","POST",{decision,reason}),"Campaign "+decision.toLowerCase()+".",()=>go("/admin/campaigns"));
const closeCampaign=()=>runAction(()=>api("/campaigns/"+selectedCampaign+"/close","POST"),"Campaign closed.",close);
const changeRole=()=>runAction(()=>api("/users/"+selectedMember+"/role","PATCH",{role}),"Role updated.",close);
const donate=()=>{
 if(!auth())return;
 if(!donationRequest.current)donationRequest.current=crypto.randomUUID();
 void runAction(()=>api("/campaigns/"+current.id+"/donations","POST",{amount,message:donationMessage,anonymous,requestId:donationRequest.current}),"Your demo contribution is recorded. Thank you!",()=>setDonationStepState(3));
};
return {ready,loadError,refresh,busy,entityMissing,canOrganize,ownPosts,submitAuth,logout,saveProfile,editPost,deletePost,reportPost,reviewPost,moderatePost,resetCampaign,reviewCampaign,closeCampaign,changeRole,search,category,sort,expanded,setSearch,setCategory,setSort,setExpanded,visibleCampaigns,card,path,setModal,tab,setTab,setSelectedCampaign,setDonationStep,go,auth,current,progress,balance,amount,setAmount,donationStep,donationMessage,setDonationMessage,anonymous,setAnonymous,flash,donate,statCards,account,visiblePosts,postCard,postTitle,setPostTitle,postBody,setPostBody,postImage,setPostImage,loadImage,publish,likes,setSelectedPost,comment,setComment,post,addReaction,addComment,authName,setAuthName,authEmail,setAuthEmail,authPass,setAuthPass,authConfirm,setAuthConfirm,authTerms,setAuthTerms,campaigns,donations,campaignImage,setCampaignImage,campaignTitle,setCampaignTitle,campaignSummary,setCampaignSummary,campaignStory,setCampaignStory,campaignGoal,setCampaignGoal,campaignEnd,setCampaignEnd,campaignCategory,setCampaignCategory,editingCampaign,saveCampaign,status,setStatus,setEditingCampaign,ownCampaigns,openCampaignEdit,decision,setDecision,reason,setReason,posts,reportReasons,members,setRole,setSelectedMember,role,member,modal,notice,setNotice,menu,setMenu,mobileNav,setMobileNav,selectedCampaign,selectedPost,selectedMember,reportReason,setReportReason,reportDetails,setReportDetails,authScreen,adminScreen,close};
}
export type ImpactState=ReturnType<typeof useImpactController>;
