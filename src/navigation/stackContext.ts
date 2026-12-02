"use client";

import { createContext, useContext } from "react";

export interface StackContextValue {
  depth: number;
  canGoBack: boolean;
  back: (opts?: { swiped?: boolean }) => void;
}

export const StackContext = createContext<StackContextValue | null>(null);

/** いちばん近い StackView の操作 (戻る) を返す。StackView の外では null。 */
export function useStack(): StackContextValue | null {
  return useContext(StackContext);
}
