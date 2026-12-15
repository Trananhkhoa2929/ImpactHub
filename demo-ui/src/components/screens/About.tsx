"use client";
import {Btn,Panel} from '@/components/ui/Primitives';
import {useImpact} from "@/components/state/context";
export default function About(){
const {go}=useImpact();
return <><div className="page-heading"><h1>About ImpactHub</h1><p>Connecting people with causes that matter.</p></div><Panel><h2>Make a difference together</h2><p>Discover approved campaigns, support causes with a simulated wallet and connect through the community forum.</p><Btn onClick={()=>go('/campaigns')}>Explore campaigns</Btn></Panel></>;
}
