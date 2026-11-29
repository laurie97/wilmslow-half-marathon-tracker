// The Christmas theme: from 1 to 27 December Ralph wears a Santa hat, snow
// falls and reindeer come out. FESTIVE_THEME can force it "on" or "off".

export const FESTIVE_FIRST_DAY = "12-01";
export const FESTIVE_LAST_DAY = "12-27";

/**
 * True if the Christmas theme should show on `date` (YYYY-MM-DD): any year
 * from 1 to 27 December, unless `setting` is "on" or "off".
 */
export function isFestive(date: string, setting?: string): boolean {
  const forced = (setting ?? "").trim().toLowerCase();
  if (forced === "on" || forced === "off") {
    const on = forced === "on";
    return on;
  }
  const monthDay = date.slice(5);
  const festive = monthDay >= FESTIVE_FIRST_DAY && monthDay <= FESTIVE_LAST_DAY;
  return festive;
}

/** A short seasonal greeting for the header, e.g. "12 sleeps to Christmas". */
export function festiveGreeting(date: string): string {
  const inDecember = date.slice(5, 7) === "12";
  const day = Number(date.slice(8, 10));
  let greeting = "Season's greetings";
  if (inDecember && day <= 23) {
    greeting = `${25 - day} sleeps to Christmas`;
  } else if (inDecember && day === 24) {
    greeting = "Christmas Eve";
  } else if (inDecember && day === 25) {
    greeting = "Merry Christmas";
  } else if (inDecember && day === 26) {
    greeting = "Happy Boxing Day";
  }
  return greeting;
}
