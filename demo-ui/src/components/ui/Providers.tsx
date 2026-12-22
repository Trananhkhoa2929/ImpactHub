"use client";
import { LazyMotion, domMax, MotionConfig } from "motion/react";
import { NuqsAdapter } from "nuqs/adapters/next/app";
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <NuqsAdapter>
      <MotionConfig reducedMotion="user" transition={{ type: "spring", stiffness: 300, damping: 25 }}>
        <LazyMotion features={domMax} strict>
          {children}
        </LazyMotion>
      </MotionConfig>
    </NuqsAdapter>
  );
}
