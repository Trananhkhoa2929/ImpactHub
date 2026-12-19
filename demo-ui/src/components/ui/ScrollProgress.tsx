"use client";

import { useScroll, useSpring } from "motion/react";
import * as m from "motion/react-m";

/** A thin page-progress indicator adapted from Motion Primitives. */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 200, damping: 42, restDelta: 0.001 });

  return <m.div aria-hidden="true" className="scroll-progress" style={{ scaleX }} />;
}
