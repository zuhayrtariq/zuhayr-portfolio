import CasePage from "@/components/work/case-page";
import { CASES, getCase } from "@/constants/projects";
import { caseMetadata } from "@/lib/metadata";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const dynamicParams = false;

export const generateStaticParams = () => CASES.map(({ slug }) => ({ slug }));

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return caseMetadata((await params).slug, false);
}

export default async function Page({ params }: Props) {
  const project = getCase((await params).slug);
  if (!project) notFound();
  return <CasePage project={project} audience="upwork" />;
}
