/** The time where Zuhayr is. Pakistan has no summer time, so it is always UTC+5. */

const OFFSET = 5 * 60;

const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi" });

export const timeThere = (now = new Date()) => clock.format(now);

export const hourThere = (now = new Date()) => (now.getUTCHours() + OFFSET / 60) % 24;

/** The lamp on the desk is on from six in the evening until six in the morning. */
export const isDark = (now = new Date()) => hourThere(now) >= 18 || hourThere(now) < 6;

/** How far ahead of the visitor Zuhayr is, in words, such as "4 and a half hours ahead of you". */
export const aheadOf = (now = new Date()) => {
  const minutes = OFFSET + now.getTimezoneOffset();
  if (!minutes) return "the same time as where you are";
  const hours = Math.floor(Math.abs(minutes) / 60);
  const rest = Math.abs(minutes) % 60;
  const part = { 0: "", 15: "a quarter", 30: "a half", 45: "three quarters" }[rest] ?? `${rest} minutes`;
  const amount = [hours || "", part].filter(Boolean).join(" and ");
  return `${amount} ${hours === 1 && !rest ? "hour" : hours ? "hours" : "of an hour"} ${minutes > 0 ? "ahead of" : "behind"} you`;
};
