"use client";
import { createContext, useContext } from "react";
import type { ImpactState } from "./model";
export const ModelContext = createContext<ImpactState | null>(null);
export function useModel() {
  const model = useContext(ModelContext);
  if (!model) throw new Error("Missing model provider");
  return model;
}
