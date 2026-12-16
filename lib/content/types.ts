export type Profile = "sde" | "research";

export type Link = { label: string; href: string };

// The main sections a content set can order. Skills, education and the GitHub graph
// are placed by each design, not by the content set.
export type SectionId =
  | "interests"
  | "news"
  | "experience"
  | "work"
  | "publications"
  | "contact";

export type Experience = {
  org: string;
  place: string;
  title: string;
  // "MM/YYYY", or null while the role is ongoing.
  start: string;
  end: string | null;
  // One sentence on what the work is, one on how it is built.
  what: string;
  how: string;
  advisor?: string;
  // Shown only in the role's detail view; every field is optional and left out until written.
  details?: ExperienceDetails;
};

export type ExperienceDetails = {
  // Further points about the work, one sentence each.
  highlights?: string[];
  // Tools used in the role.
  stack?: string[];
  links?: Link[];
  // A picture of the work, path under public/.
  image?: { src: string; alt: string };
};

// Paths under public/. A file that doesn't exist yet falls back to the design's own placeholder.
export type ProjectMedia = {
  // The still shown at rest.
  poster?: string;
  // A short demo clip.
  video?: string;
  gallery?: string[];
};

export type Project = {
  slug: string;
  name: string;
  tagline: string;
  year: string;
  what: string;
  how: string;
  stack: string[];
  links: Link[];
  // Image slot names, filled later per design.
  images: string[];
  media?: ProjectMedia;
  // An honour the project earned, drawn as a seal on its row. Only what the organisers wrote.
  recognition?: Recognition;
  // The project's own page at /projects/[slug]. Drafted from the project's code and README.
  detail?: ProjectDetail;
};

export type Recognition = {
  // The honour, with its figure: "Top 20 finalist" puts "20" at the seal's centre.
  rank: string;
  event: string;
  // Who ran it.
  by: string;
  // The round the project reached, and where it was held.
  stage: string;
  venue: string;
  // "MM/YYYY".
  date: string;
  // The competition's own page.
  href: string;
  // What the competition is, for the project's page. Public facts and the organisers' emails only.
  about: string;
  // The competition's rounds, in order; `reached` marks the one the project got to.
  path: { title: string; body: string; reached?: boolean }[];
};

export type ProjectDetail = {
  // One or two sentences: what goes in and what comes out.
  problem: string;
  // How a request moves through the system, in order.
  flow: { title: string; body: string }[];
  // Choices visible in the code, each with what it buys.
  decisions: { title: string; body: string }[];
  // The system's parts: where each lives in the repo and what it runs.
  parts: { name: string; runs: string }[];
};

export type Author = { name: string; self?: boolean };

export type Publication = {
  id: string;
  title: string;
  authors: Author[];
  venue: string;
  venueShort: string;
  year: string;
  status: string;
  // One plain sentence. Paraphrases the title only; replace with your own summary.
  summary: string;
  links: Link[];
  bibtex?: string;
  image: string;
  // A figure from the paper, path under public/.
  figure?: string;
};

export type NewsItem = { date: string; text: string; href?: string };

export type ContentSet = {
  profile: Profile;
  meta: { title: string; description: string };
  positioning: string;
  bio: string;
  // Names only: employers and venues. Never metrics.
  proofStrip: string[];
  sectionOrder: SectionId[];
  experience: Experience[];
  projects: Project[];
  // The three projects the home page shows, by slug; the rest are on /projects.
  featured: string[];
  publications: Publication[];
  researchInterests?: string[];
  news?: NewsItem[];
  cv: Link;
  closing: { heading: string; body: string };
};
