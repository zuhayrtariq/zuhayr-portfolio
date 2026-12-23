import Home from "@/components/home/home";
import JsonLd from "@/components/site/json-ld";
import { profileSchema } from "@/lib/structured-data";
import type { Metadata } from "next";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function HomePage() {
  return (
    <>
      <JsonLd data={profileSchema} />
      <Home audience="direct" />
    </>
  );
}
