"use client";
import * as m from 'motion/react-m';
import {Search} from 'lucide-react';
import {categories} from '@/lib/data';
import {Btn,Panel} from '@/components/ui/Primitives';
import {useImpact} from "@/components/state/context";
export default function CampaignList(){
const {search,category,sort,expanded,setSearch,setCategory,setSort,setExpanded,visibleCampaigns,card}=useImpact();
return <><div className="page-heading"><div className="eyebrow">Find your cause</div><h1>Explore campaigns</h1><p>Support administrator-approved campaigns and follow the progress of every donation.</p></div><div className="filter-row"><label className="search-field"><strong>Search</strong><span className="searchbox"><Search size={19}/><input placeholder="Search by campaign name..." value={search} onChange={e=>setSearch(e.target.value)}/></span></label><label>Sort: <select className="sort-select" value={sort} onChange={e=>setSort(e.target.value)}><option>Most urgent</option><option>Most funded</option><option>Name</option></select></label></div><div className="chip-row">{categories.map(c=><button key={c} className={'chip'+(category===c?' selected':'')} onClick={()=>setCategory(c)}>{c}</button>)}</div><m.div className={"campaign-grid"+(expanded?" expanded":"")} initial="hidden" animate="show" variants={{show:{transition:{staggerChildren:.05}},hidden:{}}}>{visibleCampaigns.map(card)}</m.div>{visibleCampaigns.length===0&&<Panel className="center"><Search size={30}/><h3>No campaigns found</h3><p>Try another search or category.</p></Panel>}{visibleCampaigns.length>3&&!expanded&&<div className="loadmore"><Btn kind="outline" onClick={()=>setExpanded(true)}>Load more campaigns</Btn></div>}</>;
}
