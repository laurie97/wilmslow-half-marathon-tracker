"use client";

import { createContext, useContext } from "react";

const FestiveContext = createContext(false);

/** Tells client components whether the Christmas theme is on (set by the layout). */
export function FestiveProvider({
  festive,
  children,
}: {
  festive: boolean;
  children: React.ReactNode;
}) {
  const provider = (
    <FestiveContext.Provider value={festive}>{children}</FestiveContext.Provider>
  );
  return provider;
}

/** True between 1 and 27 December, when Ralph wears his Santa hat. */
export function useFestive(): boolean {
  const festive = useContext(FestiveContext);
  return festive;
}
