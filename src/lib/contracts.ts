import { CLIENTS } from "@/constants/record";

const DAY = 86_400_000;
const START = Date.parse("2025-04-01");
/** The day the site was built. The charts of the contracts end there. */
export const TODAY = Date.now();

export const longDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const monthAndYear = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

/** How far along the chart a moment is, from 0 to 100. */
const along = (time: number) => ((time - START) / (TODAY - START)) * 100;

/** The first of every third month the charts cover. */
export const QUARTERS = (() => {
  const marks: { at: number; label: string }[] = [];
  for (let date = new Date(START); date.getTime() < TODAY - 45 * DAY; date.setUTCMonth(date.getUTCMonth() + 3)) {
    const month = date.toLocaleString("en-GB", { month: "short", timeZone: "UTC" });
    marks.push({ at: along(date.getTime()), label: marks.length && month !== "Jan" ? month : `${month} ${date.getUTCFullYear()}` });
  }
  return marks;
})();

/** Every contract, with where its bar starts and how long it is. */
export const ROWS = CLIENTS.map(({ work, hours, contracts }) => ({
  work,
  hours,
  bars: contracts.map(({ start, end }) => {
    const from = along(Date.parse(start));
    const to = end ? along(Date.parse(end)) : 100;
    const first = longDate.format(Date.parse(start));
    const says = end === start ? first : `${first} to ${end ? longDate.format(Date.parse(end)) : "now"}`;
    return { from, long: to - from, running: !end, says };
  }),
}));

/** When the first job on Upwork was. */
export const FIRST_JOB = monthAndYear.format(Date.parse("2022-08-16"));
