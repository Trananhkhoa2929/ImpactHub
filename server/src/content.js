import { Router } from 'express';
import { one, audit } from './db.js';
import { requireUser, requireAdmin, requireOrganizer, publicUser } from './auth.js';
import { fail, text, integer, id, choice, date, image } from './validation.js';

const categories=['Education','Health','Environment','Disaster relief','Animals'];
const reasons=['Spam / advertising','Harassment','Misleading content','Hate speech','Other'];
const iso=v=>v ? new Date(v).toISOString() : null;
const dateOnly=v=>v ? (typeof v==='string'?v.slice(0,10):v.toISOString().slice(0,10)) : '';
const isAdmin=u=>u?.role==='Admin';
const ownerOrAdmin=(row,u)=>!!u&&(row.owner_id===u.id||isAdmin(u));
const campaignView=(r,u)=>({id:r.id,ownerId:r.owner_id,title:r.title,summary:r.summary,story:r.story,organizer:r.organizer,category:r.category,goal:Number(r.goal),raised:Number(r.raised),donors:r.donor_count,days:Math.max(0,Math.ceil((new Date(dateOnly(r.end_date)+'T23:59:59Z').getTime()-Date.now())/86400000)||0),endDate:dateOnly(r.end_date),status:r.status,image:r.image||undefined,reviewReason:ownerOrAdmin(r,u)?r.review_reason:undefined,reviewedAt:iso(r.reviewed_at),createdAt:iso(r.created_at)});
const postView=(r,u)=>({id:r.id,ownerId:r.owner_id,title:r.title,body:r.body,author:r.author,date:iso(r.created_at),image:r.image||undefined,status:r.status,mine:r.owner_id===u?.id,hidden:['Hidden','Deleted'].includes(r.status),reported:!!r.reported,reportReason:isAdmin(u)?r.report_reason:undefined,reportDate:isAdmin(u)?iso(r.report_date):undefined,reviewReason:ownerOrAdmin(r,u)?r.review_reason:undefined,reviewedAt:iso(r.reviewed_at),reactions:Number(r.reactions),comments:r.comments||[],liked:!!r.liked});
const donationView=r=>({id:r.id,campaign:r.campaign_id,amount:Number(r.amount),date:iso(r.created_at),message:r.message,anonymous:r.anonymous});
const campaignSQL='SELECT c.*,u.name AS organizer FROM campaigns c JOIN users u ON u.id=c.owner_id';
const postSQL=`SELECT p.*,u.name AS author,
 (SELECT count(*) FROM post_reactions x WHERE x.post_id=p.id) AS reactions,
 EXISTS(SELECT 1 FROM post_reactions x WHERE x.post_id=p.id AND x.user_id=$1) AS liked,
 EXISTS(SELECT 1 FROM post_reports r WHERE r.post_id=p.id AND r.status='Pending') AS reported,
 (SELECT r.reason FROM post_reports r WHERE r.post_id=p.id AND r.status='Pending' ORDER BY r.id LIMIT 1) AS report_reason,
 (SELECT r.created_at FROM post_reports r WHERE r.post_id=p.id AND r.status='Pending' ORDER BY r.id LIMIT 1) AS report_date,
 COALESCE((SELECT json_agg(json_build_object('author',cu.name,'body',pc.body) ORDER BY pc.id) FROM post_comments pc JOIN users cu ON cu.id=pc.user_id WHERE pc.post_id=p.id),'[]'::json) AS comments
 FROM posts p JOIN users u ON u.id=p.owner_id`;
async function campaigns(db,u) {
 const rows=(await db.query(campaignSQL+" WHERE c.status='Approved' OR c.owner_id=$1 OR $2::boolean ORDER BY c.created_at DESC,c.id DESC",[u?.id??null,isAdmin(u)])).rows;
 return rows.map(r=>campaignView(r,u));
}
async function posts(db,u) {
 const rows=(await db.query(postSQL+" WHERE p.status<>'Deleted' AND (p.status='Approved' OR p.owner_id=$1 OR $2::boolean) ORDER BY p.created_at DESC,p.id DESC",[u?.id??null,isAdmin(u)])).rows;
 return rows.map(r=>postView(r,u));
}
async function findCampaign(db,target,u) {
 const r=await one(db,campaignSQL+' WHERE c.id=$1',[target]);
 if(!r||(r.status!=='Approved'&&!ownerOrAdmin(r,u)))fail(404,'Campaign not found.');
 return campaignView(r,u);
}
async function findPost(db,target,u) {
 const r=await one(db,postSQL+' WHERE p.id=$2',[u?.id??null,target]);
 if(!r||r.status==='Deleted'||(r.status!=='Approved'&&!ownerOrAdmin(r,u)))fail(404,'Post not found.');
 return postView(r,u);
}
async function locked(db,table,target) {
 // Table names are internal constants, not user input.
 const row=await one(db,'SELECT * FROM '+table+' WHERE id=$1 FOR UPDATE',[target]);
 if(!row)fail(404,'Content not found.');
 return row;
}
function owned(row,u) { if(row.owner_id!==u.id)fail(403,'Only the owner can change this content.'); }
function campaignInput(b,old) {
 const state=choice(b.status,['Draft','Pending'],'submission status');
 const title=text(b.title,'Campaign title',160),summary=text(b.summary,'Summary',300,state==='Pending'),story=text(b.story,'Story',20000);
 const category=choice(b.category,categories,'category'),goal=integer(b.goal,'Goal',10000,1000000000000);
 if(old&&goal<Number(old.raised))fail(400,'Goal cannot be lower than the amount already raised.');
 const cover=b.image===undefined?old?.image||null:image(b.image);
 if(state==='Pending'&&!cover)fail(400,'Cover image is required.');
 const end=date(b.endDate,state==='Pending');
 return {title,summary,story,category,goal,cover,end,state};
}
function postInput(b,old) {
 const body=text(b.body,'Post body',5000);
 const title=text(b.title,'Title',160,false)||body.slice(0,70);
 return {title,body,cover:b.image===undefined?old?.image||null:image(b.image)};
}
async function review(db,user,table,target,b) {
 const decision=choice(b.decision,['Approved','Rejected'],'decision');
 const reason=text(b.reason,'Review reason',1000,decision==='Rejected');
 await db.transaction(async tx=>{
   const row=await locked(tx,table,target);
   if(row.owner_id===user.id)fail(403,'You cannot review your own submission.');
   if(row.status!=='Pending')fail(409,'This item is no longer awaiting review.');
   if(table==='campaigns'&&decision==='Approved'&&dateOnly(row.end_date)<=new Date().toISOString().slice(0,10))fail(409,'Campaign end date has passed.');
   await tx.query('UPDATE '+table+' SET status=$1,review_reason=$2,reviewed_by=$3,reviewed_at=now(),updated_at=now() WHERE id=$4',[decision,reason,user.id,target]);
   await audit(tx,user.id,'review_'+decision.toLowerCase(),table==='posts'?'post':'campaign',target,{reason,from:row.status,to:decision});
 });
}

export function contentRoutes(db) {
 const r=Router();
 r.get('/bootstrap',async(req,res)=>{
   const u=req.user;
   const cs=await campaigns(db,u),ps=await posts(db,u);
   const members=isAdmin(u)?(await db.query('SELECT id,name,email,role FROM users ORDER BY id')).rows:[];
   const donations=u?(await db.query('SELECT * FROM donations WHERE user_id=$1 ORDER BY id DESC',[u.id])).rows.map(donationView):[];
   res.json({account:u?publicUser(u):null,campaigns:cs,posts:ps,members,donations,balance:u?Number(u.wallet_balance):0,likes:ps.filter(p=>p.liked).map(p=>p.id)});
 });
 r.get('/campaigns',async(req,res)=>res.json({campaigns:await campaigns(db,req.user)}));
 r.get('/campaigns/:id',async(req,res)=>res.json({campaign:await findCampaign(db,id(req.params.id),req.user)}));
 r.post('/campaigns',requireOrganizer,async(req,res)=>{
   const b=campaignInput(req.body||{});
   const target=await db.transaction(async tx=>{
     const row=await one(tx,'INSERT INTO campaigns(owner_id,title,summary,story,category,goal,image,end_date,status) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id',[req.user.id,b.title,b.summary,b.story,b.category,b.goal,b.cover,b.end,b.state]);
     await audit(tx,req.user.id,'create_'+b.state.toLowerCase(),'campaign',row.id);
     return row.id;
   });
   res.status(201).json({campaign:await findCampaign(db,target,req.user)});
 });
 r.patch('/campaigns/:id',requireOrganizer,async(req,res)=>{
   const target=id(req.params.id);
   await db.transaction(async tx=>{
     const old=await locked(tx,'campaigns',target);owned(old,req.user);
     if(!['Draft','Rejected'].includes(old.status))fail(409,'Only drafts and rejected campaigns can be edited.');
     const b=campaignInput(req.body||{},old);
     await tx.query("UPDATE campaigns SET title=$1,summary=$2,story=$3,category=$4,goal=$5,image=$6,end_date=$7,status=$8,review_reason='',reviewed_by=NULL,reviewed_at=NULL,updated_at=now() WHERE id=$9",[b.title,b.summary,b.story,b.category,b.goal,b.cover,b.end,b.state,target]);
     await audit(tx,req.user.id,'update_'+b.state.toLowerCase(),'campaign',target,{from:old.status,to:b.state});
   });
   res.json({campaign:await findCampaign(db,target,req.user)});
 });
 r.post('/campaigns/:id/review',requireAdmin,async(req,res)=>{
   const target=id(req.params.id);await review(db,req.user,'campaigns',target,req.body||{});
   res.json({campaign:await findCampaign(db,target,req.user)});
 });
 r.post('/campaigns/:id/close',requireOrganizer,async(req,res)=>{
   const target=id(req.params.id);
   await db.transaction(async tx=>{
     const old=await locked(tx,'campaigns',target);owned(old,req.user);
     if(!['Approved','Pending','Draft','Rejected'].includes(old.status))fail(409,'Campaign is already closed.');
     await tx.query("UPDATE campaigns SET status='Closed',updated_at=now() WHERE id=$1",[target]);
     await audit(tx,req.user.id,'close','campaign',target,{from:old.status});
   });
   res.json({campaign:await findCampaign(db,target,req.user)});
 });
 r.get('/posts',async(req,res)=>res.json({posts:await posts(db,req.user)}));
 r.get('/posts/:id',async(req,res)=>res.json({post:await findPost(db,id(req.params.id),req.user)}));
 r.post('/posts',requireUser,async(req,res)=>{
   const b=postInput(req.body||{});
   const target=await db.transaction(async tx=>{
     const row=await one(tx,'INSERT INTO posts(owner_id,title,body,image) VALUES ($1,$2,$3,$4) RETURNING id',[req.user.id,b.title,b.body,b.cover]);
     await audit(tx,req.user.id,'submit','post',row.id);
     return row.id;
   });
   res.status(201).json({post:await findPost(db,target,req.user)});
 });
 r.patch('/posts/:id',requireUser,async(req,res)=>{
   const target=id(req.params.id);
   await db.transaction(async tx=>{
     const old=await locked(tx,'posts',target);owned(old,req.user);
     if(!['Pending','Rejected','Approved'].includes(old.status))fail(409,'This post cannot be edited.');
     const b=postInput({title:old.title,image:undefined,...req.body},old);
     await tx.query("UPDATE posts SET title=$1,body=$2,image=$3,status='Pending',review_reason='',reviewed_at=NULL,reviewed_by=NULL,updated_at=now() WHERE id=$4",[b.title,b.body,b.cover,target]);
     await audit(tx,req.user.id,'resubmit','post',target,{from:old.status});
   });
   res.json({post:await findPost(db,target,req.user)});
 });
 r.delete('/posts/:id',requireUser,async(req,res)=>{
   const target=id(req.params.id);
   await db.transaction(async tx=>{
     const row=await locked(tx,'posts',target);owned(row,req.user);
     if(row.status==='Deleted')fail(404,'Post not found.');
     await tx.query("UPDATE posts SET status='Deleted',updated_at=now() WHERE id=$1",[target]);
     await tx.query("UPDATE post_reports SET status='Removed',reviewed_at=now() WHERE post_id=$1 AND status='Pending'",[target]);
     await audit(tx,req.user.id,'delete','post',target);
   });
   res.json({ok:true});
 });
 r.post('/posts/:id/review',requireAdmin,async(req,res)=>{
   const target=id(req.params.id);await review(db,req.user,'posts',target,req.body||{});
   res.json({post:await findPost(db,target,req.user)});
 });
 r.post('/posts/:id/reaction',requireUser,async(req,res)=>{
   const target=id(req.params.id);
   if(typeof req.body?.liked!=='boolean')fail(400,'Specify liked as true or false.');
   await db.transaction(async tx=>{
     const row=await locked(tx,'posts',target);if(row.status!=='Approved')fail(404,'Public post not found.');
     if(req.body.liked)await tx.query('INSERT INTO post_reactions(post_id,user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',[target,req.user.id]);
     else await tx.query('DELETE FROM post_reactions WHERE post_id=$1 AND user_id=$2',[target,req.user.id]);
   });
   res.json({post:await findPost(db,target,req.user)});
 });
 r.post('/posts/:id/comments',requireUser,async(req,res)=>{
   const target=id(req.params.id),body=text(req.body?.body,'Comment',2000);
   await db.transaction(async tx=>{
     const row=await locked(tx,'posts',target);if(row.status!=='Approved')fail(404,'Public post not found.');
     await tx.query('INSERT INTO post_comments(post_id,user_id,body) VALUES ($1,$2,$3)',[target,req.user.id,body]);
   });
   res.status(201).json({post:await findPost(db,target,req.user)});
 });
 r.post('/posts/:id/report',requireUser,async(req,res)=>{
   const target=id(req.params.id),reason=choice(req.body?.reason,reasons,'report reason'),details=text(req.body?.details,'Details',500,false);
   try {
     await db.transaction(async tx=>{
       const row=await locked(tx,'posts',target);
       if(row.status!=='Approved')fail(404,'Public post not found.');
       if(row.owner_id===req.user.id)fail(400,'You cannot report your own post.');
       await tx.query('INSERT INTO post_reports(post_id,reporter_id,reason,details) VALUES ($1,$2,$3,$4)',[target,req.user.id,reason,details]);
       await audit(tx,req.user.id,'report','post',target);
     });
   } catch(err){if(err.code==='23505')fail(409,'You already reported this post.');throw err;}
   res.status(201).json({ok:true});
 });
 r.post('/posts/:id/moderate',requireAdmin,async(req,res)=>{
   const target=id(req.params.id),action=choice(req.body?.action,['dismiss','hide','remove'],'moderation action');
   await db.transaction(async tx=>{
     const row=await locked(tx,'posts',target);
     if(row.owner_id===req.user.id)fail(403,'You cannot moderate reports about your own post.');
     const report=await one(tx,"SELECT id FROM post_reports WHERE post_id=$1 AND status='Pending' LIMIT 1",[target]);
     if(!report)fail(409,'No reports are awaiting review.');
     if(action!=='dismiss')await tx.query('UPDATE posts SET status=$1,updated_at=now() WHERE id=$2',[action==='hide'?'Hidden':'Deleted',target]);
     await tx.query("UPDATE post_reports SET status=$1,reviewed_by=$2,reviewed_at=now() WHERE post_id=$3 AND status='Pending'",[{dismiss:'Dismissed',hide:'Hidden',remove:'Removed'}[action],req.user.id,target]);
     await audit(tx,req.user.id,'moderate_'+action,'post',target);
   });
   res.json({ok:true});
 });
 r.post('/campaigns/:id/donations',requireUser,async(req,res)=>{
   const target=id(req.params.id),b=req.body||{};
   const amount=integer(b.amount,'Amount',10000,1000000000000),message=text(b.message,'Message',1000,false);
   if(typeof b.anonymous!=='boolean'||typeof b.requestId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(b.requestId))fail(400,'Invalid contribution request.');
   const result=await db.transaction(async tx=>{
     const u=await one(tx,'SELECT wallet_balance FROM users WHERE id=$1 FOR UPDATE',[req.user.id]);
     const prior=await one(tx,'SELECT * FROM donations WHERE user_id=$1 AND request_id=$2',[req.user.id,b.requestId]);
     if(prior) {
       if(prior.campaign_id!==target||Number(prior.amount)!==amount||prior.message!==message||prior.anonymous!==b.anonymous)fail(409,'Contribution request ID already used.');
       return {donation:donationView(prior),balance:Number(u.wallet_balance),duplicate:true};
     }
     const c=await locked(tx,'campaigns',target);
     if(c.status!=='Approved'||dateOnly(c.end_date)<=new Date().toISOString().slice(0,10))fail(409,'This campaign is not accepting contributions.');
     if(Number(u.wallet_balance)<amount)fail(400,'Insufficient demo balance.');
     const donor=await one(tx,'SELECT id FROM donations WHERE campaign_id=$1 AND user_id=$2 LIMIT 1',[target,req.user.id]);
     const d=await one(tx,'INSERT INTO donations(user_id,campaign_id,amount,message,anonymous,request_id) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *',[req.user.id,target,amount,message,b.anonymous,b.requestId]);
     await tx.query('UPDATE users SET wallet_balance=wallet_balance-$1 WHERE id=$2',[amount,req.user.id]);
     await tx.query('UPDATE campaigns SET raised=raised+$1,donor_count=donor_count+$2 WHERE id=$3',[amount,donor?0:1,target]);
     return {donation:donationView(d),balance:Number(u.wallet_balance)-amount,duplicate:false};
   });
   res.status(result.duplicate?200:201).json(result);
 });
 return r;
}
