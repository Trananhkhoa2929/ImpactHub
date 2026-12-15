"use client";
import Image from "next/image";
import * as m from "motion/react-m";
import {ChevronLeft,Heart,MessageCircle,Send,Share2} from "lucide-react";
import {Btn,Panel,Textarea} from "@/components/ui/Primitives";
import {ActionsMenu} from "@/components/ui/ExperienceControls";
import {avatar} from "@/lib/presentation";
import {useImpact} from "@/components/state/context";

export default function CommunityDetail(){
 const {account,likes,setModal,setSelectedPost,setPostBody,comment,setComment,go,auth,post,addReaction,addComment,busy}=useImpact();
 if(!post.id)return <Panel className="human-empty center"><MessageCircle size={28}/><h3>This story is no longer here.</h3><Btn onClick={()=>go("/community")}>Back to stories</Btn></Panel>;
 const liked=likes.includes(post.id);
 const own=post.ownerId===account.id;
 const published=post.status==="Approved";
 const items=[
   ...(!own&&published?[{label:"Report this post",onSelect:()=>{if(!auth())return;setSelectedPost(post.id);setModal("report")}}]:[]),
   ...(own&&post.status!=="Hidden"?[{label:"Edit story",onSelect:()=>{setSelectedPost(post.id);setPostBody(post.body);setModal("edit-post")}}]:[]),
   ...(own?[{label:"Delete story",danger:true,onSelect:()=>{setSelectedPost(post.id);setModal("delete-post")}}]:[])
 ];
 return <>
   <button className="textlink" onClick={()=>go("/community")}><ChevronLeft size={16}/> Back to stories</button>
   <div className="post-detail">
     <Panel className="article-story">
       <div className="between"><div className="author"><span className="avatar">{avatar(post.author)}</span><div><strong>{post.author}</strong><small>{new Date(post.date).toLocaleString()}</small></div></div>
       {!!items.length&&<ActionsMenu label="More post actions" items={items}/>}</div>
       <h1>{post.title}</h1>
       {!published&&<div className="transparency-note"><span className="pill" data-status={post.status}>{post.status}</span><span>{post.reviewReason||"This story is not public."}</span></div>}
       {post.image&&<Image className="post-upload mb-6" src={post.image} alt="Photo attached to this community story" width={800} height={450} unoptimized/>}
       <p className="longtext">{post.body}</p>
       {published&&<><div className="post-action-divider"><span className="muted small">{post.reactions} reactions &middot; {post.comments.length} comments</span></div><div className="post-actions">
         <m.button disabled={busy} whileTap={{scale:.96}} aria-pressed={liked} className={liked?"selected":""} onClick={()=>addReaction(post.id)}><Heart size={18}/> {liked?"Supported":"Show support"}</m.button>
         <button onClick={()=>{setSelectedPost(post.id);setModal("share")}}><Share2 size={18}/> Share</button>
       </div></>}
     </Panel>
     {published&&<Panel className="discussion-section"><h2>Join the conversation <span className="muted">({post.comments.length})</span></h2>
       {!post.comments.length&&<p className="muted">Be the first to leave a kind word.</p>}
       {post.comments.map((c,i)=><div className="comment" key={i}><span className="avatar">{avatar(c.author)}</span><div><strong>{c.author}</strong><p>{c.body}</p></div></div>)}
       <Textarea label={account.loggedIn?"Comment as "+account.name:"Leave a comment"} value={comment} onChange={setComment} placeholder="What would you like to share?"/>
       <Btn disabled={busy||!comment.trim()} onClick={()=>addComment(post.id)}><Send size={16}/> Post comment</Btn>
     </Panel>}
   </div>
 </>;
}
