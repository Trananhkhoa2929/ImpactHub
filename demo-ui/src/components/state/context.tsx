"use client";
import {createContext,useContext} from "react";
import type {ImpactState} from "./controller";
export const ImpactContext=createContext<ImpactState|null>(null);
export function useImpact(){const state=useContext(ImpactContext);if(!state)throw new Error("Missing ImpactHub provider");return state}
