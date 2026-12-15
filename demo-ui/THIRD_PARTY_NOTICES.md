# Third-party animation references

ImpactHub's animation work was researched against the repositories below. The downloaded source snapshots are kept outside the application repository at `D:\ImpactHub_UI_Animation_Research`.

## Adapted in the frontend

- **Magic UI** — [github.com/magicuidesign/magicui](https://github.com/magicuidesign/magicui), MIT License. The in-view number ticker pattern informs `src/components/ui/AnimatedNumber.tsx`; the confetti example informs `src/components/ui/DonationCelebration.tsx`.
- **Motion Primitives** — [github.com/ibelick/motion-primitives](https://github.com/ibelick/motion-primitives), MIT License. The scroll-progress and in-view entrance patterns inform `src/components/ui/ScrollProgress.tsx` and `src/components/ui/Reveal.tsx`.
- **Animate UI** — [github.com/imskyleen/animate-ui](https://github.com/imskyleen/animate-ui), MIT + Commons Clause. The magnetic pointer interaction informs `src/components/ui/Magnetic.tsx`.
- **canvas-confetti** — [github.com/catdad/canvas-confetti](https://github.com/catdad/canvas-confetti), ISC License. Used by the donation-success celebration.

The application components are adapted to ImpactHub's existing Motion setup, semantic CSS tokens, and reduced-motion preference. They are not redistributed as standalone copies of the upstream libraries.

## Reviewed but not added as runtime dependencies

- **React Bits** — [github.com/DavidHDev/react-bits](https://github.com/DavidHDev/react-bits), MIT + Commons Clause. Its CountUp and scroll-reveal patterns were reviewed; Magic UI's smaller number ticker and the existing Motion stack were a better fit for this app.
- **AutoAnimate** — [github.com/formkit/auto-animate](https://github.com/formkit/auto-animate), MIT. Not added because the app already uses Motion for campaign-list staggering and layout transitions.
- **Lenis** — [github.com/darkroomengineering/lenis](https://github.com/darkroomengineering/lenis), MIT. Not added because native browser scrolling is preferable for this app's accessibility, mobile behavior, and reduced-motion support.
