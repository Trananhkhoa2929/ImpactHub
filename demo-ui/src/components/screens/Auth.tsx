"use client";
import Image from "next/image";
import {Heart, ChevronLeft} from "lucide-react";
import {Btn,Panel,Field} from "@/components/ui/Primitives";
import {useImpact} from "@/components/state/context";

export default function Auth(){
  const {path,setAccount,login,authName,setAuthName,authEmail,setAuthEmail,authPass,setAuthPass,authConfirm,setAuthConfirm,authTerms,setAuthTerms,flash,go}=useImpact();
  const signup=path==="/register";
  const submit=async()=>{
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(authEmail.trim())||!authPass.trim())return flash("Check your email and password, then try again.");
    if(signup&&(!authName.trim()||authPass.length<8||!/\d/.test(authPass)||authPass!==authConfirm||!authTerms))return flash("Please check your name, password, confirmation and agreement.");
    // UC-02 uses the API (JWT, ADR-003). Registration (UC-01) is still simulated in this browser.
    if(!signup){const roles=await login(authEmail,authPass);if(!roles)return;setAuthPass("");flash("Good to see you again.");go(roles.includes("ADMIN")?"/admin/campaigns":"/campaigns");return}
    setAccount(a=>({...a,loggedIn:true,name:authName.trim(),email:authEmail.trim()}));
    setAuthPass("");setAuthConfirm("");
    flash(signup?"Welcome to the community!":"Good to see you again.");go("/campaigns");
  };
  return <div className="auth-page">
    <aside className="auth-art">
      <button className="brand" onClick={()=>go("/")}><Heart size={22}/><span>Impact</span><span>Hub</span></button>
      <Image src="/photos/community.webp" alt="Volunteers working together to sort donations" width={1000} height={650} sizes="(max-width:850px) 100vw, 45vw"/>
      <div><div className="eyebrow">Community first</div><h2>There is room for a little more kindness.</h2><p>Find a cause, share a story, and keep track of the ways you take part.</p><small className="photo-disclaimer">Illustrative photography</small></div>
    </aside>
    <Panel className="auth-card">
      <button className="textlink mb-6" onClick={()=>go("/")}><ChevronLeft size={16}/> Back to ImpactHub</button>
      <div className="auth-heading"><h1>{signup?"Make yourself at home.":"Welcome back."}</h1><p className="muted">{signup?"Create an account to join the community.":"Sign in to pick up where you left off."}</p></div>
      {signup&&<Field label="Your name" value={authName} onChange={setAuthName} placeholder="Full name"/>}
      <Field label="Email address" type="email" value={authEmail} onChange={setAuthEmail} placeholder="you@example.com"/>
      <Field label="Password" type="password" value={authPass} onChange={setAuthPass} placeholder={signup?"Create a password":"Enter your password"} hint={signup?"At least 8 characters, including a number.":""}/>
      {signup&&<><Field label="Confirm password" type="password" value={authConfirm} onChange={setAuthConfirm} placeholder="Re-enter your password"/><label className="checkline"><input type="checkbox" checked={authTerms} onChange={e=>setAuthTerms(e.target.checked)}/><span>I agree to the demo terms of use and privacy policy.</span></label></>}
      <div className="auth-submit"><Btn onClick={submit}>{signup?"Create account":"Log in"}</Btn></div>
      <div className="auth-switch">{signup?"Already part of the community? ":"New here? "}<button className="textlink" onClick={()=>go(signup?"/login":"/register")}>{signup?"Log in":"Create an account"}</button></div>
      <p className="funding-demo-note">Student demo only. Use test credentials, not a real password.{signup?" Registration is simulated in this browser.":""}</p>
    </Panel>
  </div>;
}
