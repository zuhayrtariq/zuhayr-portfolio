import Home from "@/components/home/home";
import { FOCUSES, getFocus } from "@/constants/focus";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const dynamicParams = false;

export const generateStaticParams = () => FOCUSES.map(({ slug }) => ({ focus: slug }));

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

type Props = { params: Promise<{ focus: string }> };

/** The Upwork home page, with the work closest to one kind of job first. */
export default async function UpworkFocusHome({ params }: Props) {
  const focus = getFocus((await params).focus);
  if (!focus) notFound();
  return <Home audience="upwork" focus={focus} />;
}
