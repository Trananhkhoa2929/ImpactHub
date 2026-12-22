/** Original geometric characters for ImpactHub. Decorative; no product state. */
type FriendKind = "blue" | "green" | "yellow" | "orange";

export function Friend({ kind = "blue", className = "" }: { kind?: FriendKind; className?: string }) {
  const body = {
    blue: <rect x="42" y="30" width="100" height="142" rx="50" fill="var(--playful-blue)" />,
    green: (
      <>
        <rect x="35" y="63" width="113" height="63" rx="31" fill="var(--playful-green)" />
        <rect x="35" y="112" width="113" height="62" rx="31" fill="var(--playful-green)" />
      </>
    ),
    yellow: (
      <>
        <circle cx="91" cy="48" r="30" fill="var(--playful-yellow)" />
        <circle cx="132" cy="77" r="30" fill="var(--playful-yellow)" />
        <circle cx="119" cy="126" r="30" fill="var(--playful-yellow)" />
        <circle cx="66" cy="126" r="30" fill="var(--playful-yellow)" />
        <circle cx="51" cy="77" r="30" fill="var(--playful-yellow)" />
        <circle cx="91" cy="89" r="41" fill="var(--playful-yellow)" />
      </>
    ),
    orange: <rect x="33" y="42" width="120" height="120" rx="37" fill="var(--playful-orange)" />,
  };
  return (
    <svg
      className={`pf-friend pf-friend-${kind} ${className}`}
      viewBox="0 0 184 230"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <g stroke="var(--foreground)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M72 153 C73 174 62 184 61 201 L44 201 M111 154 C110 175 122 187 121 203 L138 203" />
        <path d="M44 96 C23 98 14 85 20 70 M142 98 C161 99 170 88 166 76" />
      </g>
      {body[kind]}
      <g fill="var(--foreground)">
        <ellipse cx="77" cy="89" rx="3.4" ry="5.1" />
        <ellipse cx="107" cy="89" rx="3.4" ry="5.1" />
      </g>
      <path d="M84 108 Q92 115 101 108" stroke="var(--foreground)" strokeWidth="2.6" strokeLinecap="round" />
      {kind === "green" && (
        <path d="M88 146 C66 132 75 115 87 126 C99 112 113 131 88 146Z" fill="var(--playful-purple)" />
      )}
      {kind === "blue" && (
        <path d="M135 24 L139 13 L143 24 L154 28 L143 32 L139 43 L135 32 L124 28Z" fill="var(--playful-purple)" />
      )}
    </svg>
  );
}

export function HeroFriends() {
  return (
    <div className="pf-hero-friends" aria-hidden="true">
      <div className="pf-friends-left">
        <Friend kind="blue" />
        <Friend kind="yellow" />
      </div>
      <div className="pf-friends-right">
        <Friend kind="green" />
        <Friend kind="orange" />
      </div>
      <svg className="pf-spark pf-spark-one" viewBox="0 0 32 32" fill="none">
        <path d="M16 2 L19 12 L29 16 L19 19 L16 30 L12 19 L2 16 L12 12Z" fill="var(--playful-purple)" />
      </svg>
      <svg className="pf-spark pf-spark-two" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="7" fill="var(--playful-blue)" />
      </svg>
    </div>
  );
}

export function WelcomeIllustration() {
  return (
    <div className="pf-welcome-art" aria-hidden="true">
      <Friend kind="blue" />
      <Friend kind="green" />
      <Friend kind="yellow" />
    </div>
  );
}
