"use client";

import { useEffect, useRef } from "react";
import confetti from "canvas-confetti";
import { useReducedMotion } from "motion/react";

/** A short, reduced-motion-aware celebration adapted from Magic UI's Confetti example. */
export function DonationCelebration() {
  const hasFired = useRef(false);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (prefersReducedMotion || hasFired.current) return;
    hasFired.current = true;

    const palette = ["#285b45", "#6f9d78", "#d8b66a", "#f1e5c9", "#a9c6a9"];
    void confetti({
      particleCount: 58,
      spread: 66,
      startVelocity: 30,
      gravity: 0.92,
      origin: { x: 0.5, y: 0.66 },
      colors: palette,
      disableForReducedMotion: true,
      zIndex: 120,
    });

    const timer = window.setTimeout(() => {
      void confetti({
        particleCount: 34,
        spread: 92,
        startVelocity: 24,
        gravity: 0.96,
        origin: { x: 0.5, y: 0.62 },
        colors: palette,
        disableForReducedMotion: true,
        zIndex: 120,
      });
    }, 180);

    return () => window.clearTimeout(timer);
  }, [prefersReducedMotion]);

  return null;
}
