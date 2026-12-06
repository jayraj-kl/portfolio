import type { Metadata } from "next";
import { ProjectsIndex } from "@/components/home/projects-pages";

export const metadata: Metadata = {
  title: "Projects",
  description:
    "Every project Jayraj Ladkat has built, each with a short demo from its real interface and a page on how it is built.",
  alternates: { canonical: "/projects" },
};

export default function Projects() {
  return <ProjectsIndex />;
}
