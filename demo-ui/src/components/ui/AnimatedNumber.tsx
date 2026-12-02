"use client";

import { useEffect, useRef } from "react";
import { useInView, useMotionValue, useReducedMotion, useSpring } from "motion/react";

type AnimatedNumberProps = {
  value: number;
  format?: (value: number) => string;
  className?: string;
};

const defaultFormat = (value: number) => value.toLocaleString("vi-VN");

/** A restrained, in-view number ticker adapted from Magic UI's NumberTicker. */
export function AnimatedNumber({ value, format = defaultFormat, className }: AnimatedNumberProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, margin: "0px" });
  const prefersReducedMotion = useReducedMotion();
  const motionValue = useMotionValue(value);
  const springValue = useSpring(motionValue, { damping: 38, stiffness: 115, mass: 0.7 });

  useEffect(
    () => springValue.on("change", (latest) => {
      if (ref.current) ref.current.textContent = format(Math.round(latest));
    }),
    [format, springValue],
  );

  useEffect(() => {
    if (prefersReducedMotion) {
      motionValue.jump(value);
    } else if (isInView) {
      motionValue.set(value);
    }
  }, [isInView, motionValue, prefersReducedMotion, value]);

  return (
    <span ref={ref} className={className} aria-label={format(value)}>
      {format(value)}
    </span>
  );
}
