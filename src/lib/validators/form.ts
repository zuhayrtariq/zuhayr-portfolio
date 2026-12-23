import { CALLS } from "@/constants/call";
import { isPossible } from "@/lib/call";
import { z } from "zod";

/** What the contact form may send. The form checks the same rules first, and words the problems for the visitor. */
export const FormValidator = z.object({
  name: z.string().trim().min(2).max(50),
  email: z.email(),
  phone: z.string().trim().max(30),
  message: z.string().trim().min(10).max(2000),
});

const isZone = (zone: string) => {
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
};

/** What asking for a call adds to it. */
export const CallValidator = z.object({
  minutes: z.coerce.number().refine((minutes) => CALLS.some((call) => call.minutes === minutes)),
  at: z.coerce.date().refine((at) => isPossible(at)),
  zone: z.string().max(60).refine(isZone),
});
