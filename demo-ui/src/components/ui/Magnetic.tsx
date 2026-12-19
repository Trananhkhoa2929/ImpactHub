"use client";

import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { useCallback } from "react";
import { useMotionValue, useReducedMotion, useSpring } from "motion/react";
import * as m from "motion/react-m";

/** A small desktop-only magnetic wrapper adapted from Animate UI's Magnetic primitive. */
export function Magnetic({ children, className }: { children: ReactNode; className?: string }) {
  const reduceMotion = useReducedMotion();
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 150, damping: 20, mass: 0.35 });
  const y = useSpring(rawY, { stiffness: 150, damping: 20, mass: 0.35 });

  const reset = useCallback(() => {
    rawX.set(0);
    rawY.set(0);
  }, [rawX, rawY]);

  const handlePointerMove = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (reduceMotion || event.pointerType !== "mouse") return;
    const rect = event.currentTarget.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    const distance = Math.hypot(dx, dy);
    const range = 120;

    if (distance <= range) {
      const strength = (1 - distance / range) * 0.14;
      rawX.set(dx * strength);
      rawY.set(dy * strength);
    } else {
      reset();
    }
  }, [rawX, rawY, reduceMotion, reset]);

  return (
    <m.div className={className} style={{ x, y }} onPointerMove={handlePointerMove} onPointerLeave={reset}>
      {children}
    </m.div>
  );
}
