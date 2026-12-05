"use client";

import * as m from "motion/react-m";
import { Search } from "lucide-react";
import { Btn, Panel } from "@/components/ui/Primitives";
import { Reveal } from "@/components/ui/Reveal";
import { useImpact } from "@/components/state/context";

export default function CampaignList() {
  const { data, path, search, sort, expanded, setSearch, setSort, setExpanded, visibleCampaigns, card } = useImpact();
  const list = data.publicList;
  const isHome = path === "/";

  return (
    <>
      <Reveal>
        <div className="page-heading">
          <div className="eyebrow">Find your cause</div>
          {isHome ? <h2 className="discovery-heading">Someone could use your help.</h2> : <h1>Find a cause to support.</h1>}
          <p>Find a story you care about and see how far each fundraiser has come.</p>
          <small className="photo-disclaimer">Approved campaigns · no real payments</small>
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
      {/* Category chips are not built: PA2 has no campaign category (PA3 §6.2.6). */}
      <m.div className={`campaign-grid${expanded ? " expanded" : ""}`} initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.05 } }, hidden: {} }}>
        {visibleCampaigns.map(card)}
      </m.div>
      {list.loading && <p className="muted">Loading campaigns…</p>}
      {list.error && <p className="status-note" role="alert">{list.error.message} <button className="textlink" onClick={data.reload}>Try again</button></p>}
      {!list.loading && !list.error && visibleCampaigns.length === 0 && <Panel className="human-empty center"><Search size={30} /><h3>Nothing quite matches yet.</h3><p>Try another search, or take a look at all the causes.</p><Btn kind="outline" onClick={()=>setSearch("")}>See all campaigns</Btn></Panel>}
      {visibleCampaigns.length > 3 && !expanded && <div className="loadmore"><Btn kind="outline" onClick={() => setExpanded(true)}>Load more campaigns</Btn></div>}
    </>
  );
}
