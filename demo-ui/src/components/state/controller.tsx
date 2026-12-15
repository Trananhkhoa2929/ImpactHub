"use client";
import {useEffect,useMemo,useState} from 'react';
import {useQueryStates,parseAsString,parseAsBoolean} from 'nuqs';
import * as m from 'motion/react-m';
import {useStored} from '@/lib/use-stored';
import {useRouter,usePathname} from 'next/navigation';
import Image from 'next/image';
import {Campaign,Post,Donation,Member,initialCampaigns,initialPosts,demoReports,initialMembers,initialDonations,money} from '@/lib/data';
import {Btn,Panel} from '@/components/ui/Primitives';
import {artwork,BLUR,pct,avatar} from '@/lib/presentation';
import {AnimatedNumber} from '@/components/ui/AnimatedNumber';
import {api,ApiError,getToken,setToken,isUuid,toCampaign,type CampaignForm} from '@/lib/api';
import {allowed,routeNeed,tokenExpired,ROLE_LABEL,type Role} from '@/lib/access';
import {useCampaignData} from '@/components/state/campaigns';
type Account={loggedIn:boolean;name:string;email:string;role:string;bio:string;roles?:string[]};
type Modal=''|'login'|'register'|'share'|'report'|'edit-post'|'delete-post'|'close-campaign'|'change-role';
export function useImpactController(){
const router=useRouter();
const pathname=usePathname();
const path=pathname||'/campaigns';
const data=useCampaignData(path);
const [account,setAccount]=useStored<Account>('impact-account',{loggedIn:false,name:'',email:'',role:'',bio:'',roles:[]});
// A session exists only with a token from the API; the roles decide which screens are shown (BR-01, BR-16).
const roles=account.loggedIn?(account.roles||[]):[];
const hasRole=(role:Role)=>roles.includes(role);
const routeAllowed=allowed(routeNeed(path),account.loggedIn,roles);
useEffect(()=>{if(account.loggedIn&&tokenExpired(getToken())){setToken(null);setAccount(a=>({...a,loggedIn:false,roles:[]}))}},[account.loggedIn,path,setAccount]);
const [campaigns,setCampaigns]=useStored<Campaign[]>('impact-campaigns',initialCampaigns);
const [posts,setPosts]=useStored<Post[]>('impact-posts',[...initialPosts,...demoReports]);
const [donations,setDonations]=useStored<Donation[]>('impact-donations',initialDonations);
const [members,setMembers]=useStored<Member[]>('impact-members',initialMembers);
const [balance,setBalance]=useStored('impact-wallet',2500000);
const [likes,setLikes]=useStored<number[]>('impact-likes',[]);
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
const [selectedCampaign,setSelectedCampaign]=useState<number|string>(1);
const [selectedPost,setSelectedPost]=useState(1);
const [selectedMember,setSelectedMember]=useState(1);
const [role,setRole]=useState('Donor');
const [decision,setDecision]=useState('Approved');
const [reason,setReason]=useState('');
const [reportReason,setReportReason]=useState('Spam / advertising');
const [reportReasons,setReportReasons]=useStored<Record<number,string>>('impact-report-reasons',{101:'Spam / advertising',102:'Harassment',103:'Misleading content'});
const [reportDetails,setReportDetails]=useState('');
const [postTitle,setPostTitle]=useState('');
const [postBody,setPostBody]=useState('');
const [postImage,setPostImage]=useState('');
const [comment,setComment]=useState('');
const [amount,setAmount]=useState(100000);
const [donationStep,setDonationStep]=useState(0);
const [donationMessage,setDonationMessage]=useState('');
const [anonymous,setAnonymous]=useState(false);
const [campaignImage,setCampaignImage]=useState('');
const [campaignTitle,setCampaignTitle]=useState('');
const [campaignSummary,setCampaignSummary]=useState('');
const [campaignStory,setCampaignStory]=useState('');
const [campaignGoal,setCampaignGoal]=useState('50000000');
const [campaignEnd,setCampaignEnd]=useState('');
const [campaignCategory,setCampaignCategory]=useState('Education');
const [campaignCover,setCampaignCover]=useState<File|null>(null);
const [campaignErrors,setCampaignErrors]=useState<Record<string,string>>({});
const [campaignBusy,setCampaignBusy]=useState(false);
const [editingCampaign,setEditingCampaign]=useState<number|string|null>(null);
const [editingStatus,setEditingStatus]=useState('');
const [authName,setAuthName]=useState('');
const [authEmail,setAuthEmail]=useState('');
const [authPass,setAuthPass]=useState('');
const [authConfirm,setAuthConfirm]=useState('');
const [authTerms,setAuthTerms]=useState(false);
const authScreen=path==='/login'||path==='/register';
const adminScreen=path.startsWith('/admin/');
const flash=(msg:string)=>{setNotice(msg);window.setTimeout(()=>setNotice(''),3500)};
const loadImage=(file:File|null,apply:(s:string)=>void)=>{if(!file)return;if(!file.type.startsWith('image/'))return flash('Choose an image file.');if(file.size>2000000)return flash('Please select an image smaller than 2 MB.');const reader=new FileReader();reader.onload=()=>{apply(String(reader.result||''));flash('Image attached successfully.')};reader.readAsDataURL(file)};
const go=(url:string)=>{setModal('');setMenu(false);setMobileNav(false);router.push(url);};
const auth=()=>{if(!account.loggedIn){setModal('login');return false}return true};
const detailId=Number(path.split('/').find(segment=>/^\d+$/.test(segment)))||1;
const routeCampaignId=path.match(/^\/(?:admin\/)?campaigns\/([^/]+)/)?.[1]||'';
const currentLoad=path.startsWith('/admin/')?{loading:data.review.loading,error:data.review.error,campaign:data.review.data?.campaign||null}:{loading:data.detail.loading,error:data.detail.error,campaign:data.detail.data};
const placeholder:Campaign={id:routeCampaignId,title:currentLoad.error?'Campaign not available':'Loading campaign…',organizer:'',category:'',raised:0,goal:0,donors:0,days:0,status:'',story:''};
const current=isUuid(routeCampaignId)?(currentLoad.campaign&&String(currentLoad.campaign.id)===routeCampaignId?currentLoad.campaign:placeholder):(campaigns.find(c=>c.id===detailId)||campaigns.find(c=>c.id===selectedCampaign)||campaigns[0]);
const post=posts.find(p=>p.id===detailId)||posts.find(p=>p.id===selectedPost)||posts[0];
const member=members.find(m=>m.id===detailId)||members[0];
// FR-03.4, FR-04.3: only campaigns the API returns as public (Approved/Active, then Closed). No category: PA3 §6.2.6.
const publicCampaigns=data.publicList.data;
const visibleCampaigns=useMemo(()=>publicCampaigns.filter(c=>(c.title+' '+c.organizer+' '+(c.summary||'')).toLowerCase().includes(search.toLowerCase())).sort((a,b)=>(a.apiStatus==='CLOSED'?1:0)-(b.apiStatus==='CLOSED'?1:0)||(sort==='Most urgent'?a.days-b.days:sort==='Most funded'?b.raised-a.raised:a.title.localeCompare(b.title))),[publicCampaigns,search,sort]);
const visiblePosts=posts.filter(p=>!p.hidden&&!p.moderationOnly&&(p.title+' '+p.body+' '+p.author).toLowerCase().includes(search.toLowerCase()));
const ownCampaigns=data.mine.data;
const statCards=(data:{label:string;value:string;detail:string}[])=> <div className="stats">{data.map(s=>{const digits=s.value.replace(/\D/g,'');const numeric=digits.length>0&&/^[\d.,\s₫đ?+-]+$/.test(s.value);const suffix=s.value.match(/[^\d.,\s+-]+$/)?.[0]||'';const width=digits.length>1&&digits.startsWith('0')?digits.length:0;const format=(value:number)=>`${width?String(Math.round(value)).padStart(width,'0'):new Intl.NumberFormat('vi-VN').format(Math.round(value))}${suffix?' '+suffix:''}`;return <Panel key={s.label}><div className="eyebrow">{s.label}</div><div className="metric">{numeric?<AnimatedNumber value={Number(digits)} format={format}/>:s.value}</div><div className="muted small">{s.detail}</div></Panel>})}</div>;
const progress=(c:Campaign,big=false)=>{const value=Math.max(0,Math.min(100,pct(c)));return <div className={'progress'+(big?' big':'')} role="progressbar" aria-label={`Campaign funding progress: ${value}%`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}><m.span initial={{width:`${value*.92}%`}} animate={{width:`${value}%`}} transition={{duration:.72,ease:[.22,1,.36,1]}}/></div>};
const card=(c:Campaign)=><m.article key={c.id} className="campaign-card" variants={{hidden:{opacity:.94,y:8},show:{opacity:1,y:0}}}><button type="button" className="cover campaign-photo-link" onClick={()=>go('/campaigns/'+c.id)} aria-label={'Read about '+c.title}><Image className="cover-upload" src={c.image||artwork(c)} alt={c.image?c.title:c.category+' - illustrative photo'} width={1000} height={650} sizes="(max-width:640px) 100vw, (max-width:850px) 50vw, (max-width:1200px) 42vw, 33vw" placeholder="blur" blurDataURL={BLUR} unoptimized={!!c.image}/>{!c.image&&<span className="image-note">Illustrative photo</span>}</button><div className="campaign-body">{c.category&&<span className="category-kicker">{c.category}</span>}<h3><button className="link-title text-left w-full" onClick={()=>go('/campaigns/'+c.id)}>{c.title}</button></h3><p className="muted campaign-organizer">By {c.organizer}</p><div className="between amounts"><strong>{money(c.raised)}</strong><span className="funding-percent">{pct(c)}%</span></div>{progress(c)}<p className="muted small campaign-supporters">{c.donors.toLocaleString('en-US')} supporters <span aria-hidden="true">&middot;</span> {c.apiStatus==='CLOSED'?'Closed':c.days+(c.days===1?' day left':' days left')}</p><div className="campaign-card-actions"><Btn kind="ghost" onClick={()=>go('/campaigns/'+c.id)}>Read story</Btn>{c.apiStatus!=='CLOSED'&&<Btn kind="primary" onClick={()=>{if(auth()){setDonationStep(0);go('/campaigns/'+c.id+'/donate')}}}>Donate</Btn>}</div></div></m.article>;
const postCard=(p:Post)=><Panel className="post-card" key={p.id}><div className="author"><span className="avatar">{avatar(p.author)}</span><div><strong>{p.author}</strong><small>{p.date}</small></div></div><div className="post-preview-content"><div className="post-preview-copy"><h3><button className="link-title text-left w-full" onClick={()=>go('/community/'+p.id)}>{p.title}</button></h3><p>{p.body.split('\n')[0]}</p></div>{p.image&&<button type="button" className="post-thumbnail" onClick={()=>go('/community/'+p.id)} aria-label={'Read '+p.title}><Image src={p.image} alt="Photo attached to this community post" width={480} height={320} unoptimized/></button>}</div><div className="between post-preview-footer"><span className="muted small">{p.reactions} reactions &middot; {p.comments.length} comments</span><Btn kind="ghost" onClick={()=>go('/community/'+p.id)}>Read story</Btn></div></Panel>;
const close=()=>setModal('');
const updatePost=(id:number,fn:(p:Post)=>Post)=>setPosts(a=>a.map(p=>p.id===id?fn(p):p));
const addReaction=(id:number)=>{if(!auth())return;const already=likes.includes(id);setLikes(v=>already?v.filter(n=>n!==id):[...v,id]);updatePost(id,p=>({...p,reactions:p.reactions+(already?-1:1)}))};
const addComment=(id:number)=>{if(!auth())return;if(!comment.trim())return flash('Enter a comment before posting.');updatePost(id,p=>({...p,comments:[...p.comments,{author:account.name,body:comment}]}));setComment('');flash('Thanks for joining the conversation.')};
const publish=()=>{if(!auth())return;if(!postBody.trim())return flash('Post content is required.');if(postBody.length>5000)return flash('Post must be no more than 5,000 characters.');const id=Date.now();setPosts(a=>[{id,title:postTitle.trim()||postBody.trim().slice(0,70),body:postBody,author:account.name,date:new Date().toLocaleString('en-GB'),reactions:0,comments:[],mine:true,image:postImage},...a]);setPostTitle('');setPostBody('');setPostImage('');flash('Your story is live. Thanks for sharing!');go('/community')};
const apiFailed=(error:unknown)=>{const e=error instanceof ApiError?error:new ApiError(0,'Something went wrong. Try again.');if(e.status===401){setAccount(a=>({...a,loggedIn:false}));flash(e.message);go('/login');return e}flash(e.message);return e};
const campaignForm=():CampaignForm=>({title:campaignTitle,summary:campaignSummary,story:campaignStory,goalAmount:campaignGoal.trim(),deadline:campaignEnd,cover:campaignCover});
// Client-side checks with the messages of the Create Campaign screen (PA3 §6.2.3); the API checks them again.
const validateCampaign=(submit:boolean)=>{const e:Record<string,string>={};const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());const goal=campaignGoal.trim();
if(!campaignTitle.trim()||campaignTitle.trim().length>150)e.title='Enter a title of up to 150 characters.';
if(campaignSummary.trim().length>200||(submit&&!campaignSummary.trim()))e.summary='Write a summary of up to 200 characters.';
if(submit&&!campaignStory.trim())e.story='Tell donors what the campaign is for.';
if((goal||submit)&&!(/^\d+$/.test(goal)&&Number(goal)>0))e.goalAmount='Enter a goal greater than 0 VND.';
if(submit&&(!campaignEnd||campaignEnd<=today))e.deadline='Choose an end date after today.';
if(submit&&!campaignCover&&!campaignImage)e.cover='Choose a PNG or JPG cover image.';
setCampaignErrors(e);return Object.keys(e).length===0};
/** UC-10 (create, A2 draft) and UC-11 (edit; A3 rejected → draft; A4 submit; step 9 active → pending). */
const saveCampaign=async(submit:boolean)=>{if(campaignBusy)return;if(!account.loggedIn){go('/login');return}
if(!validateCampaign(submit)){flash('Some campaign information is missing or invalid. Correct the highlighted fields.');return}
setCampaignBusy(true);
try{let saved;
if(editingCampaign===null)saved=await api.create(campaignForm(),submit);
else{saved=await api.update(String(editingCampaign),campaignForm(),editingStatus);setEditingStatus(saved.status);setCampaignCover(null);setCampaignImage(saved.coverImageUrl||'');
if(submit&&saved.status==='DRAFT')saved=await api.submit(saved.id,'DRAFT');}
setEditingCampaign(null);setCampaignCover(null);setCampaignErrors({});data.reload();
flash(saved.status==='PENDING_APPROVAL'?'Campaign submitted for approval. It will be public after an administrator approves it.':saved.status==='ACTIVE'?'No changes to save.':'Draft saved. It is not public and has not been sent for review.');
go('/my-campaigns')}
catch(error){const e=apiFailed(error);if(e.fields)setCampaignErrors(e.fields)}
finally{setCampaignBusy(false)}};
const resetCampaignForm=()=>{setEditingCampaign(null);setEditingStatus('');setCampaignTitle('');setCampaignSummary('');setCampaignStory('');setCampaignGoal('');setCampaignEnd('');setCampaignImage('');setCampaignCover(null);setCampaignErrors({})};
const openCampaignEdit=(c:Campaign)=>{setEditingCampaign(c.id);setEditingStatus(c.apiStatus||'');setCampaignTitle(c.title);setCampaignSummary(c.summary||'');setCampaignStory(c.story);setCampaignGoal(c.goal?String(c.goal):'');setCampaignEnd(c.deadline||'');setCampaignImage(c.image||'');setCampaignCover(null);setCampaignErrors({});go('/campaigns/create')};
/** UC-11 A4: submit a draft for review. */
const submitCampaign=async(c:Campaign)=>{try{await api.submit(String(c.id),c.apiStatus||'DRAFT');flash('Campaign submitted for approval.')}catch(error){const e=apiFailed(error);if(e.status===400){openCampaignEdit(c);setCampaignErrors(e.fields)}}finally{data.reload()}};
/** UC-11 A1 (FR-03.3), after the confirmation dialog. */
const closeCampaign=async()=>{const c=ownCampaigns.find(x=>x.id===selectedCampaign);setModal('');if(!c)return;try{await api.close(String(c.id),c.apiStatus||'ACTIVE');flash('Campaign closed. It no longer accepts donations; its donation history is kept.')}catch(error){apiFailed(error)}finally{data.reload()}};
/** UC-13: record the administrator decision. */
const decideCampaign=async(decision:'APPROVED'|'REJECTED',reasonText:string)=>{try{const saved=await api.decide(String(current.id),decision,reasonText);flash(saved.status==='ACTIVE'?'Campaign approved. It is now public.':'Campaign rejected. The organizer can see your reason.');setReason('');data.reload();go('/admin/campaigns');return true}catch(error){const e=apiFailed(error);if(e.status===409)data.reload();return false}};
/** UC-02 against the API: the token is kept for the campaign requests. */
const login=async(email:string,password:string):Promise<string[]|null>=>{try{const r=await api.login(email.trim(),password);setToken(r.token);const top=(['ADMIN','ORGANIZER','VOLUNTEER','DONOR'] as Role[]).find(x=>r.user.roles.includes(x));setAccount(a=>({...a,loggedIn:true,name:r.user.fullName,email:r.user.email,roles:r.user.roles,role:top?ROLE_LABEL[top]:''}));return r.user.roles}catch(error){apiFailed(error);return null}};
const signOut=()=>{setToken(null);setAccount(a=>({...a,loggedIn:false,roles:[]}));go('/campaigns')};
const donate=()=>{if(!Number.isFinite(amount)||!Number.isInteger(amount)||amount<10000||amount>balance||current.status!=='Approved')return flash('Invalid amount or insufficient demo wallet balance.');setBalance(n=>n-amount);setCampaigns(a=>a.map(c=>c.id===current.id?{...c,raised:c.raised+amount,donors:c.donors+1}:c));setDonations(a=>[{id:Date.now(),campaign:current.id,amount,date:new Date().toLocaleString('vi-VN'),message:donationMessage,anonymous},...a]);setDonationStep(3);flash('Your demo contribution is recorded. Thank you!')};
return {roles,hasRole,routeAllowed,data,currentLoad,campaignCover,setCampaignCover,campaignErrors,setCampaignErrors,campaignBusy,editingStatus,resetCampaignForm,submitCampaign,closeCampaign,decideCampaign,login,signOut,toCampaign,search,category,sort,expanded,setSearch,setCategory,setSort,setExpanded,visibleCampaigns,card,path,setModal,tab,setTab,setSelectedCampaign,setDonationStep,go,auth,current,progress,balance,amount,setAmount,donationStep,donationMessage,setDonationMessage,anonymous,setAnonymous,flash,donate,statCards,account,setAccount,visiblePosts,postCard,postTitle,setPostTitle,postBody,setPostBody,postImage,setPostImage,loadImage,publish,likes,setSelectedPost,comment,setComment,post,addReaction,addComment,authName,setAuthName,authEmail,setAuthEmail,authPass,setAuthPass,authConfirm,setAuthConfirm,authTerms,setAuthTerms,campaigns,donations,campaignImage,setCampaignImage,campaignTitle,setCampaignTitle,campaignSummary,setCampaignSummary,campaignStory,setCampaignStory,campaignGoal,setCampaignGoal,campaignEnd,setCampaignEnd,campaignCategory,setCampaignCategory,editingCampaign,saveCampaign,status,setStatus,setEditingCampaign,ownCampaigns,openCampaignEdit,setCampaigns,decision,setDecision,reason,setReason,posts,reportReasons,setPosts,updatePost,members,setRole,setSelectedMember,role,member,setMembers,modal,notice,setNotice,menu,setMenu,mobileNav,setMobileNav,selectedCampaign,selectedPost,selectedMember,reportReason,setReportReason,setReportReasons,reportDetails,setReportDetails,authScreen,adminScreen,close};
}
export type ImpactState=ReturnType<typeof useImpactController>;
