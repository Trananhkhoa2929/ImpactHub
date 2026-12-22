import Image from "next/image";
import { ChevronDown, Flame, Search, ArrowDownAZ, TrendingUp, Clock, Heart, MessageCircle } from "lucide-react";
import type { ReactNode } from "react";
import { Friend } from "./PlayfulIllustrations";
import { useModel } from "./context";
import { Field, Select } from "./primitives";
import "./browse-header.css";

function Rays() {
  return (
    <svg className="browse-rays" viewBox="0 0 46 52" aria-hidden="true">
      <path
        d="M6 15 15 3M16 27l21-6M16 40l18 5"
        fill="none"
        stroke="currentColor"
        strokeWidth="7"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function BrowseHeader({ forum, search, children }: { forum?: boolean; search?: boolean; children?: ReactNode }) {
  return (
    <section className="rb-wide browse-header">
      <div className="browse-copy">
        <h1>
          {forum ? (search ? "Find a story." : "Better together.") : "Find your cause."}
          <Rays />
        </h1>
        <p>{forum ? "ImpactHub community" : "Every act of giving matters."}</p>
        {children}
      </div>
      <div className="browse-friend" aria-hidden="true">
        <Friend kind={forum ? "blue" : "green"} />
        <Rays />
      </div>
      <div className="browse-photo">
        <Image
          src={forum ? "/photos/community.webp" : "/photos/education.webp"}
          alt={forum ? "Community volunteers" : "Education fundraiser"}
          width={640}
          height={300}
          sizes="(max-width: 700px) 78vw, 35vw"
        />
        <Rays />
      </div>
    </section>
  );
}

export function BrowseSearch({
  label = "Search",
  placeholder,
  submit = false,
  value,
  onChange,
}: {
  label?: string;
  placeholder: string;
  submit?: boolean;
  value?: string;
  onChange?: (value: string) => void;
}) {
  const m = useModel();
  return (
    <div className="browse-search">
      <Field label={label} value={value ?? m.search} onChange={onChange ?? m.setSearch} placeholder={placeholder} />
      {submit ? (
        <button type="submit" aria-label="Search">
          <Search aria-hidden="true" />
        </button>
      ) : (
        <Search aria-hidden="true" />
      )}
      <Rays />
    </div>
  );
}

const sortIcons = { "Most urgent": Flame, "Most funded": TrendingUp, Name: ArrowDownAZ };

const storyIcons = { Latest: Clock, "Most reactions": Heart, "Most comments": MessageCircle };

export function BrowseSort({ forum = false }: { forum?: boolean }) {
  const m = useModel();
  const icons: Record<string, typeof Flame> = forum ? storyIcons : sortIcons;
  const options = Object.keys(icons);
  const value = options.includes(m.sort) ? m.sort : options[0];
  const Icon = icons[value];
  return (
    <div className="browse-sort">
      <Select label="Sort by" value={value} onChange={m.setSort} options={options} />
      <Icon aria-hidden="true" fill={Icon === Flame ? "currentColor" : "none"} />
      <ChevronDown aria-hidden="true" />
    </div>
  );
}
