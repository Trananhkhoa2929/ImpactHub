"use client";
import * as m from "motion/react-m";
import { Plus, Search, MessageCircle } from "lucide-react";
import { Btn, Panel } from "@/components/ui/Primitives";
import { useImpact } from "@/components/state/context";

export default function CommunityList(){
  const {path,account,setModal,search,setSearch,flash,go,auth,visiblePosts,postCard,ownPosts}=useImpact();
  const isSearch=path.endsWith("search");
  return <div className="human-community-page">
    <div className="page-heading community-heading">
      <span className="eyebrow">The ImpactHub community</span>
      <h1>{isSearch?"Find a conversation.":"Good ideas are worth sharing."}</h1>
      <p>{isSearch?"Look for a story, a topic or someone you remember.":"A place to swap stories, ask questions and learn from people who care."}</p>
    </div>
    {!account.loggedIn&&<Panel className="guest-panel"><h3>Make yourself at home.</h3><p>Everyone can read the stories here. Sign in if you would like to join the conversation.</p><Btn onClick={()=>setModal("login")}>Join the conversation</Btn></Panel>}
    {account.loggedIn&&ownPosts.some(p=>p.status!=="Approved")&&<Panel><h2>My stories awaiting publication</h2>{ownPosts.filter(p=>p.status!=="Approved").map(p=><div className="review-item" key={p.id}><div><h3>{p.title}</h3><span className="pill" data-status={p.status}>{p.status}</span>{p.reviewReason&&<p className="muted small">{p.reviewReason}</p>}</div><Btn kind="ghost" onClick={()=>go("/community/"+p.id)}>View story</Btn></div>)}</Panel>}
    <div className="between community-toolbar">
      <div><h2>{isSearch?"Search results":"From the community"}</h2><p className="muted small">{visiblePosts.length} {visiblePosts.length===1?"story":"stories"}</p></div>
      <Btn onClick={()=>auth()&&go("/community/create")}><Plus size={17}/> Share a story</Btn>
    </div>
    <div className="filter-row community-search-row">
      <label className="searchbox"><Search size={18}/><input aria-label="Search community stories" placeholder="Find a story or a topic" value={search} onChange={e=>setSearch(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")go("/community/search"+(search?"?q="+encodeURIComponent(search):""))}}/></label>
      <Btn kind="outline" onClick={()=>isSearch?(search.trim()?flash(visiblePosts.length+" matching stories"):flash("Enter a word or topic to search.")):go("/community/search"+(search?"?q="+encodeURIComponent(search):""))}>Search</Btn>
    </div>
    <m.div className="forum-list" initial="hidden" animate="show" variants={{hidden:{},show:{transition:{staggerChildren:.045}}}}>
      {visiblePosts.map(post=><m.div key={post.id} variants={{hidden:{opacity:.92,y:8},show:{opacity:1,y:0}}} transition={{duration:.32,ease:[.22,1,.36,1]}}>{postCard(post)}</m.div>)}
    </m.div>
    {!visiblePosts.length&&<Panel className="human-empty center"><MessageCircle size={28}/><h3>{search?"We couldn't find that story.":"Every conversation starts somewhere."}</h3><p>{search?"Try a different word or browse all stories.":"Share something small that might help someone else."}</p><Btn kind="outline" onClick={()=>search?setSearch(""):auth()&&go("/community/create")}>{search?"Clear search":"Share a story"}</Btn></Panel>}
    {!!visiblePosts.length&&<p className="endnote">You&apos;re all caught up.</p>}
  </div>;
}
