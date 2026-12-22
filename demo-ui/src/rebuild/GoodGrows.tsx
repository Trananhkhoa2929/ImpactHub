import Link from "next/link";

const principles = [
  {
    title: "Give with confidence",
    body: "Support approved campaigns with clear goals.",
    href: "/campaigns",
    color: "#6abaff",
  },
  { title: "Find your people", body: "Connect with a caring community.", href: "/community", color: "#00ad62" },
  { title: "Make an impact", body: "Follow the causes you support.", href: "/donations", color: "#ff7900" },
];

function Smile() {
  return (
    <g fill="none" stroke="#101010" strokeWidth="5" strokeLinecap="round">
      <path d="M-23 0q8 15 16 0M7 0q8 15 16 0" />
      <path d="M-34 10Q0 40 34 10" />
    </g>
  );
}

function Clover() {
  return <path d="M0-37C-30-73-78-29-39 0C-73 29-31 75 0 38C29 75 74 30 39 0C75-30 30-74 0-37Z" />;
}

function KindHeart() {
  return <path d="M0-31C-29-69-92-5 0 48C92-5 29-69 0-31Z" />;
}

export function GoodGrows() {
  return (
    <section className="rb-container rb-section growth" aria-labelledby="growth-title">
      <div>
        <h2 id="growth-title">
          Good grows{" "}
          <span>
            together.
            <svg
              aria-hidden="true"
              viewBox="0 0 300 82"
              fill="none"
              stroke="#ffca09"
              strokeWidth="6"
              strokeLinecap="round"
            >
              <path d="M98 79Q169 64 250 80M270 31l10-7m-6 17 14-1m-16 11 10 6" />
            </svg>
          </span>
        </h2>
        <p>A community where kindness, support, and real impact grow together.</p>
      </div>
      <div className="growth-links">
        {principles.map(({ title, body, href, color }, i) => (
          <Link key={href} href={href}>
            <svg viewBox="0 0 135 100" aria-hidden="true" fill={color}>
              <rect x="0" y="20" width="118" height="78" rx="39" opacity=".19" />
              <g transform="translate(60 58) scale(.8)">
                {i === 0 ? <Clover /> : i === 1 ? <KindHeart /> : <circle r="50" />}
                <g transform="translate(0 -11) scale(.77)">
                  <Smile />
                </g>
              </g>
              <path d="M108 14l3-9m7 16 9-5" stroke={color} strokeWidth="6" strokeLinecap="round" />
            </svg>
            <h3>{title}</h3>
            <p>{body}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
