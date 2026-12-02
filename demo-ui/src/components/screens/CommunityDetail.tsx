"use client";
import Image from "next/image";
import * as m from "motion/react-m";
import {ChevronLeft,Flag,Heart,MessageCircle,Send,Share2} from "lucide-react";
import {Btn,Panel,Textarea} from "@/components/ui/Primitives";
import {ActionsMenu} from "@/components/ui/ExperienceControls";
import {avatar} from "@/lib/presentation";
import {useImpact} from "@/components/state/context";

export default function CommunityDetail(){
  const {account,likes,setModal,setSelectedPost,setPostBody,comment,setComment,flash,go,auth,post,addReaction,addComment}=useImpact();
  if(!post)return <Panel className="human-empty center"><MessageCircle size={28}/><h3>This story is no longer here.</h3><Btn onClick={()=>go("/community")}>Back to stories</Btn></Panel>;
  const liked=likes.includes(post.id);
  const own=post.mine||post.author===account.name;
  return <>
    <button className="textlink" onClick={()=>go("/community")}><ChevronLeft size={16}/> Back to stories</button>
    <div className="post-detail">
      <Panel className="article-story">
        <div className="between"><div className="author"><span className="avatar">{avatar(post.author)}</span><div><strong>{post.author}</strong><small>{post.date}</small></div></div>
          <ActionsMenu label="More post actions" items={[{label:"Report this post",onSelect:()=>{if(!auth())return;if(post.reported)return flash("You have already reported this post.");setSelectedPost(post.id);setModal("report")}},...(own?[{label:"Edit story",onSelect:()=>{setSelectedPost(post.id);setPostBody(post.body);setModal("edit-post")}},{label:"Delete story",danger:true,onSelect:()=>{setSelectedPost(post.id);setModal("delete-post")}}]:[])]}/>
        </div>
        <h1>{post.title}</h1>
        {post.image&&<Image className="post-upload mb-6" src={post.image} alt="Photo attached to this community story" width={800} height={450} unoptimized/>}
        <p className="longtext">{post.body}</p>
        <div className="post-action-divider"><span className="muted small">{post.reactions} reactions &middot; {post.comments.length} comments</span></div>
        <div className="post-actions">
          <m.button whileTap={{scale:.96}} aria-pressed={liked} className={liked?"selected":""} onClick={()=>addReaction(post.id)}><Heart size={18}/> {liked?"Supported":"Show support"}</m.button>
          <button onClick={()=>{setSelectedPost(post.id);setModal("share")}}><Share2 size={18}/> Share</button>
          <button onClick={()=>{if(!auth())return;if(post.reported)return flash("You have already reported this post.");setSelectedPost(post.id);setModal("report")}} aria-label="Report post" className="sr-only focus:not-sr-only"><Flag size={18}/> Report</button>
        </div>
      </Panel>
      <Panel className="discussion-section"><h2>Join the conversation <span className="muted">({post.comments.length})</span></h2>
        {!post.comments.length&&<p className="muted">Be the first to leave a kind word.</p>}
        {post.comments.map((c,i)=><div className="comment" key={i}><span className="avatar">{avatar(c.author)}</span><div><strong>{c.author}</strong><p>{c.body}</p></div></div>)}
        <Textarea label={account.loggedIn?"Comment as "+account.name:"Leave a comment"} value={comment} onChange={setComment} placeholder="What would you like to share?"/>
        <Btn disabled={!comment.trim()} onClick={()=>addComment(post.id)}><Send size={16}/> Post comment</Btn>
      </Panel>
    </div>
  </>;
}
