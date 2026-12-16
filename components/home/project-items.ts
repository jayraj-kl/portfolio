// Server only (it reads the file system): turns a project from lib/content into what the
// work rows and the project pages draw. Shared by the home page, /projects and /projects/[slug].

import { existsSync } from "node:fs";
import path from "node:path";
import type { Project } from "@/lib/content";
import { PROJECT_FIELD_DESCRIPTIONS } from "./halftone";
import type { WorkItem } from "./work";

// A slot's file is used only when it exists under public/; otherwise the generated field or monogram stands in.
export function publicFile(rel: string | undefined | null) {
  if (!rel) return null;
  const clean = rel.replace(/^\//, "");
  return existsSync(path.join(process.cwd(), "public", clean)) ? `/${clean}` : null;
}

// Filter categories derived from each project's stack.
const CATEGORY_OF: Record<string, string> = {
  LangGraph: "LLM",
  LangChain: "LLM",
  Pinecone: "LLM",
  "Claude API": "LLM",
  "Gemini API": "LLM",
  "Google ADK": "LLM",
  "Apache Kafka": "Infra",
  Redis: "Infra",
  Docker: "Infra",
  Daytona: "Infra",
  "AWS ECS": "Infra",
  "AWS S3": "Infra",
  "Cloudflare Workers": "Infra",
  PostgreSQL: "Data",
  Prisma: "Data",
  MongoDB: "Data",
  "Next.js": "Web",
  React: "Web",
  "WebContainer API": "Web",
  Hono: "Web",
};
export const CATEGORY_ORDER = ["LLM", "Infra", "Data", "Web"];

export function categoriesOf(p: Project) {
  const set = new Set(p.stack.map((s) => CATEGORY_OF[s]).filter(Boolean));
  return CATEGORY_ORDER.filter((c) => set.has(c));
}

export function usedCategories(items: WorkItem[]) {
  return CATEGORY_ORDER.filter((cat) => items.some((i) => i.categories.includes(cat)));
}

// Each stack entry's mark on Simple Icons (or under public/stack/). null where there is none
// (Daytona, Pinecone, and the AWS marks Simple Icons no longer carries): those get initials.
const STACK_SLUG: Record<string, string | null> = {
  Python: "python",
  TypeScript: "typescript",
  LangGraph: "langgraph",
  LangChain: "langchain",
  "Apache Kafka": "apachekafka",
  Docker: "docker",
  Daytona: null,
  PostgreSQL: "postgresql",
  "Node.js": "nodedotjs",
  "AWS ECS": null,
  "AWS S3": null,
  "Next.js": "nextdotjs",
  Pinecone: null,
  Prisma: "prisma",
  React: "react",
  "WebContainer API": "stackblitz",
  "Claude API": "claude",
  Redis: "redis",
  "Socket.IO": "socketdotio",
  MongoDB: "mongodb",
  Hono: "hono",
  "Gemini API": "googlegemini",
  "Google ADK": "google",
  "Cloudflare Workers": "cloudflareworkers",
};

export const stackLogos = (stack: string[]) => stack.map((name) => ({ name, slug: STACK_SLUG[name] ?? null }));

export function toWorkItem(p: Project): WorkItem {
  const poster = publicFile(p.media?.poster);
  return {
    slug: p.slug,
    name: p.name,
    tagline: p.tagline,
    year: p.year,
    stack: p.stack,
    link: p.links[0] ?? null,
    categories: categoriesOf(p),
    poster,
    video: publicFile(p.media?.video),
    recognition: p.recognition ?? null,
    label: poster
      ? `${p.name}: its landing page.`
      : `Placeholder poster for ${p.name}: ${PROJECT_FIELD_DESCRIPTIONS[p.slug] ?? "a shaded sphere"}, rendered as a diagonal line-screen halftone.`,
  };
}
