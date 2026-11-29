"use client";

import { useFestive } from "./Festive";

/** Ralph, the app's raccoon mascot, running in his race bib (and a Santa hat at Christmas). */
export default function RaccoonLogo({
  size,
  className = "",
}: {
  size: number;
  className?: string;
}) {
  const festive = useFestive();
  const logo = (
    <img
      src={festive ? "/raccoon-festive.svg" : "/raccoon.svg"}
      alt={festive ? "Ralph the raccoon in a Santa hat" : "Ralph the raccoon"}
      title="Ralph"
      width={size}
      height={size}
      className={`raccoon ${className}`.trim()}
    />
  );
  return logo;
}
