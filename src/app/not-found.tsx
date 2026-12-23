import NotFoundBody from "@/components/site/not-found-body";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Page not found",
  description: "There is no page at this address.",
};

export default function NotFound() {
  return <NotFoundBody />;
}
