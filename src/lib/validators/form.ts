import { z } from "zod";

/** What the contact form may send. The form checks the same rules first, and words the problems for the visitor. */
export const FormValidator = z.object({
  name: z.string().trim().min(2).max(50),
  email: z.email(),
  phone: z.string().trim().max(30),
  message: z.string().trim().min(10).max(2000),
});
