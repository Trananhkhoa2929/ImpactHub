"use client";

import * as m from "motion/react-m";
import { Search } from "lucide-react";
import { categories } from "@/lib/data";
import { Btn, Panel } from "@/components/ui/Primitives";
import { Reveal } from "@/components/ui/Reveal";
import { useImpact } from "@/components/state/context";

export default function CampaignList() {
  const { path, search, category, sort, expanded, setSearch, setCategory, setSort, setExpanded, visibleCampaigns, card } = useImpact();
  const isHome = path === "/";

  return (
    <>
      <Reveal>
        <div className="page-heading">
          <div className="eyebrow">Find your campaign</div>
          {isHome ? <h2 className="discovery-heading">Someone could use your help.</h2> : <h1>Find a cause to support.</h1>}
          <p>Find a story you care about and see how far each fundraiser has come.</p>
          <small className="photo-disclaimer">Sample campaigns · illustrative photos · no real payments</small>
        </div>
      </Reveal>
      <Reveal delay={0.06}>
        <div className="filter-row">
          <label className="search-field">
            <strong>Search</strong>
            <span className="searchbox">
              <Search size={19} />
              <input placeholder="Search by cause or organizer" value={search} onChange={(event) => setSearch(event.target.value)} />
            </span>
          </label>
          <label>Sort: <select className="sort-select" value={sort} onChange={(event) => setSort(event.target.value)}><option>Most urgent</option><option>Most funded</option><option>Name</option></select></label>
        </div>
      </Reveal>
      <Reveal delay={0.1}>
        <div className="chip-row">
          {categories.map((item) => <m.button key={item} layout aria-pressed={category === item} className={`chip${category === item ? " selected" : ""}`} onClick={() => setCategory(item)}>{category === item && <m.span layoutId="campaign-category-active" className="chip-active-indicator" transition={{ type: "spring", stiffness: 360, damping: 32 }} /> }<span className="chip-label">{item}</span></m.button>)}
        </div>
      </Reveal>
      <m.div className={`campaign-grid${expanded ? " expanded" : ""}`} initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.05 } }, hidden: {} }}>
        {visibleCampaigns.map(card)}
      </m.div>
      {visibleCampaigns.length === 0 && <Panel className="human-empty center"><Search size={30} /><h3>Nothing quite matches yet.</h3><p>Try another search, or take a look at all the causes.</p><Btn kind="outline" onClick={()=>{setSearch("");setCategory("All")}}>See all campaigns</Btn></Panel>}
      {visibleCampaigns.length > 3 && !expanded && <div className="loadmore"><Btn kind="outline" onClick={() => setExpanded(true)}>Load more campaigns</Btn></div>}
    </>
  );
}
