import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProjectPage, projectBySlug } from "@/components/home/projects-pages";
import { ALL_PROJECTS } from "@/lib/content";

// Every project page is built ahead of time; any other slug is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return ALL_PROJECTS.map((p) => ({ slug: p.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = projectBySlug(slug);
  if (!p) return {};
  return {
    title: p.name,
    description: `${p.tagline}. ${p.what}`,
    alternates: { canonical: `/projects/${p.slug}` },
  };
}

export default async function Project({ params }: Props) {
  const { slug } = await params;
  const p = projectBySlug(slug);
  if (!p) notFound();
  return <ProjectPage project={p} />;
}
