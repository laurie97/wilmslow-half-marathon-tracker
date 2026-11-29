// What day it is for the app: today in the app time zone, or DEMO_TODAY in
// demo mode.

import { appTimezone, isDemo } from "./config";
import { todayIn } from "./dates";
import { isFestive } from "./festive";

/** Today's date in the app time zone (or DEMO_TODAY in demo mode). */
export async function today(): Promise<string> {
  let date = todayIn(appTimezone());
  if (isDemo()) {
    const { demoToday } = await import("./demo");
    date = demoToday();
  }
  return date;
}

/** True while the Christmas theme is on (see lib/festive.ts). */
export async function festiveToday(): Promise<boolean> {
  const festive = isFestive(await today(), process.env.FESTIVE_THEME);
  return festive;
}
