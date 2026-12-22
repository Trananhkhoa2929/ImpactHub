# Third-party animation references

ImpactHub's animation work was researched against the repositories below. The downloaded source snapshots are kept outside the application repository at `D:\ImpactHub_UI_Animation_Research`.

## Adapted earlier, no longer included

An earlier version of the interface contained components based on Magic UI, Motion Primitives, Animate UI and canvas-confetti. The current application does not use them, so the components and the canvas-confetti package were removed. They remain in the Git history.

## Reviewed but not added as runtime dependencies

- **React Bits** — [github.com/DavidHDev/react-bits](https://github.com/DavidHDev/react-bits), MIT + Commons Clause. Its CountUp and scroll-reveal patterns were reviewed; Magic UI's smaller number ticker and the existing Motion stack were a better fit for this app.
- **AutoAnimate** — [github.com/formkit/auto-animate](https://github.com/formkit/auto-animate), MIT. Not added because the app already uses Motion for campaign-list staggering and layout transitions.
- **Lenis** — [github.com/darkroomengineering/lenis](https://github.com/darkroomengineering/lenis), MIT. Not added because native browser scrolling is preferable for this app's accessibility, mobile behavior, and reduced-motion support.
