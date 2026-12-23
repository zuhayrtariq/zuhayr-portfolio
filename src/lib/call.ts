import { CALLS, priceOf } from "@/constants/call";
import { hourThere, timeThere } from "./islamabad";

const DAY = 86_400_000;

/** Calls start on the hour, between ten in the morning and eleven at night in Islamabad. */
const OPENS = 10;
const CLOSES = 23;

/** How many days ahead can be picked, starting tomorrow. */
const AHEAD = 10;

export interface CallDay {
  /** Midnight at the start of the day, where the visitor is. */
  date: Date;
  starts: Date[];
}

/** The next days, in the visitor's own time zone, with the hours that Zuhayr is awake for. */
export const daysFrom = (now: Date): CallDay[] =>
  Array.from({ length: AHEAD }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + index + 1);
    const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
    const starts: Date[] = [];
    // Some places are half an hour off, so the hours are counted in Islamabad's time.
    for (let time = Math.ceil(date.getTime() / 3_600_000) * 3_600_000; time < next.getTime(); time += 3_600_000) {
      const start = new Date(time);
      if (hourThere(start) >= OPENS && hourThere(start) <= CLOSES) starts.push(start);
    }
    return { date, starts };
  });

const dayIn = (zone?: string) => new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: zone });
const timeIn = (zone?: string) => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: zone });

export const dayOf = (date: Date, zone?: string) => dayIn(zone).format(date);
export const timeOf = (date: Date, zone?: string) => timeIn(zone).format(date);

/** A call as the visitor would say it: "an hour on Tuesday 29 December at 14:00 (19:00 in Islamabad)". */
export const callInWords = (minutes: number, at: Date) =>
  `${CALLS.find((call) => call.minutes === minutes)!.inText} on ${dayOf(at)} at ${timeOf(at)} (${timeThere(at)} in Islamabad)`;

export interface AskedCall {
  minutes: number;
  at: Date;
  zone: string;
}

/** The same call for the email Zuhayr gets: their own time first, then the visitor's. */
export const callForZuhayr = ({ minutes, at, zone }: AskedCall) => {
  const here = "Asia/Karachi";
  const stamp = (date: Date) => date.toISOString().replace(/[-:]|\.\d+/g, "");
  return {
    title: `${CALLS.find((call) => call.minutes === minutes)!.name}, $${priceOf(minutes)}`,
    yours: `${dayOf(at, here)} at ${timeOf(at, here)}, your time`,
    theirs: `${dayOf(at, zone)} at ${timeOf(at, zone)} for them (${zone.replace(/_/g, " ")})`,
    calendar: (name: string) =>
      `https://calendar.google.com/calendar/render?${new URLSearchParams({
        action: "TEMPLATE",
        text: `Call with ${name}`,
        dates: `${stamp(at)}/${stamp(new Date(at.getTime() + minutes * 60_000))}`,
      })}`,
  };
};

/** Whether a call that was asked for can happen: on the hour, in the days that can be picked. */
export const isPossible = (at: Date, now = new Date()) =>
  at.getTime() > now.getTime() &&
  at.getTime() < now.getTime() + (AHEAD + 2) * DAY &&
  at.getUTCMinutes() === 0 &&
  hourThere(at) >= OPENS &&
  hourThere(at) <= CLOSES;
