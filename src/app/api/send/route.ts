import { NewMessageEmail } from "@/components/email-template";
import { SITE } from "@/constants/site";
import { callForZuhayr } from "@/lib/call";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { CallValidator, FormValidator } from "@/lib/validators/form";
import { Resend } from "resend";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return Response.json({ error: "Email service is not configured" }, { status: 500 });
  }

  const limit = rateLimit(clientKey(req, "send"), 5, 10 * 60_000);
  if (!limit.ok) {
    return Response.json({ error: "Too many messages" }, { status: 429, headers: { "Retry-After": String(limit.retryAfter) } });
  }

  const formData = await req.formData().catch(() => null);
  const parsed = FormValidator.safeParse({
    name: formData?.get("name") ?? "",
    email: formData?.get("email") ?? "",
    phone: formData?.get("phone") ?? "",
    message: formData?.get("message") ?? "",
  });
  // A request for a call comes with how long it is and when.
  const wantsCall = Boolean(formData?.get("minutes"));
  const asked = CallValidator.safeParse(Object.fromEntries(["minutes", "at", "zone"].map((key) => [key, formData?.get(key) ?? ""])));
  if (!parsed.success || (wantsCall && !asked.success)) {
    return Response.json({ error: "Invalid message" }, { status: 400 });
  }
  const call = wantsCall && asked.success ? callForZuhayr(asked.data) : undefined;
  const { name, email, phone, message } = parsed.data;
  // The visitor's name becomes the sender's display name, so keep header syntax out of it.
  const displayName = name.replace(/[<>"\r\n]/g, "").trim() || "Portfolio visitor";

  try {
    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send({
      from: `${displayName} <zuhayr@resend.dev>`,
      to: [SITE.email],
      replyTo: email,
      subject: call ? `${displayName} wants a call: ${call.yours}` : `${displayName} wrote to you from your portfolio`,
      react: NewMessageEmail({
        name,
        email,
        phone,
        message,
        call: call && { ...call, calendar: call.calendar(displayName) },
      }),
    });

    // The provider's error can name the account and its limits, so it goes to the log and not to the visitor.
    if (error) {
      console.error("Contact email failed", error);
      return Response.json({ error: "The message could not be sent" }, { status: 502 });
    }

    return Response.json({ id: data?.id });
  } catch (error) {
    console.error("Contact email failed", error);
    return Response.json({ error: "The message could not be sent" }, { status: 500 });
  }
}
