import { TECH_STACK } from "@/lib/constants";
import type { Link, Project, Publication } from "./types";

export const SHARED = {
  name: "Jayraj Ladkat",
  fullName: "Jayraj Kiran Ladkat",
  wordmark: "JAYRAJ",
  email: "jayrajkladkat@gmail.com",
  location: "Gurugram / Pune, India",
  timeZone: "Asia/Kolkata",
  githubUsername: "jayraj-kl",
  // Set this to a Cal.com or Calendly link to show the "Schedule a meeting" action.
  calendarUrl: "",
  socials: [
    { label: "GitHub", href: "https://github.com/jayraj-kl" },
    {
      label: "LinkedIn",
      href: "https://www.linkedin.com/in/jayraj-ladkat-25534626b/",
    },
    { label: "X", href: "https://x.com/JayrajKLadkat" },
  ] satisfies Link[],
  education: {
    degree: "B.Tech. in Computer Science and Engineering",
    school: "MIT World Peace University",
    place: "Pune, Maharashtra, India",
    start: "10/2022",
    end: "10/2026",
  },
  techStack: TECH_STACK,
  // Affiliation and venue logos under public/logos/, matched by the start of a display name
  // (an org, a school, a venue or a proof-strip entry); the longest match wins, so a venue can
  // have its own logo and fall back to its publisher's. A missing file shows the design's fallback.
  logos: {
    // The University of Waterloo's logo stands in for TIGER-Lab.
    "TIGER-Lab": "/logos/uwaterloo.png",
    "Publicis Sapient": "/logos/publicis-sapient.svg",
    // From the company's LinkedIn page.
    "Elixir AI": "/logos/elixir-ai.jpg",
    "Centre for Development of Advanced Computing": "/logos/cdac.svg",
    "MIT World Peace University": "/logos/mit-wpu.jpg",
    "IEEE HiPC": "/logos/hipc.png",
    // ICBDS has no logo of its own, so it takes IEEE's.
    IEEE: "/logos/ieee.svg",
  } as Record<string, string>,
};

export function logoFor(name: string): string | undefined {
  const key = Object.keys(SHARED.logos)
    .filter((prefix) => name.startsWith(prefix))
    .sort((a, b) => b.length - a.length)[0];
  return key ? SHARED.logos[key] : undefined;
}

// Projects and papers appear in both content sets, so their wording lives here once.
export const PROJECTS = {
  dexterio: {
    slug: "dexterio",
    name: "Dexterio",
    tagline: "Autonomous educational animation engine",
    year: "2026",
    what: "Turns a topic into a narrated Manim animation that explains it.",
    how: "A LangGraph planner with retrieval writes the storyboard and the scene code, and a Kafka-fed worker fleet renders that untrusted code in isolated Daytona and Docker sandboxes, with PostgreSQL checkpoints so a run can resume.",
    stack: ["Python", "TypeScript", "LangGraph", "Apache Kafka", "Docker", "Daytona", "PostgreSQL"],
    links: [{ label: "Code", href: "https://github.com/jayraj-kl/dexterio" }],
    images: ["dexterio-1", "dexterio-2", "dexterio-3"],
    media: { poster: "/work/dexterio/poster.jpg", video: "/work/dexterio/demo.mp4" },
    detail: {
      problem: "A lesson topic goes in; a rendered Manim animation that explains it comes out, and the student can then ask for changes to that same video.",
      flow: [
        { title: "Queue", body: "The API mints a thread ID, hands it straight back to the browser and publishes the render task to Kafka." },
        { title: "Write", body: "A worker in the Kafka consumer group runs a LangGraph agent that writes the Manim scene, guided by the Manim skill files bundled with the agent." },
        { title: "Render", body: "The agent's render tool runs that scene in a Daytona sandbox built with Manim and LaTeX, and returns the video, or the error so the agent can fix its code and try again." },
        { title: "Deliver", body: "The worker marks the thread ready or failed in PostgreSQL, the browser polls the thread until then, and a revision resumes the same thread." },
      ],
      decisions: [
        { title: "Agent state lives in PostgreSQL", body: "The LangGraph checkpointer is backed by PostgreSQL, so any worker can resume any thread by its ID, and a thread survives a worker restart." },
        { title: "Kafka for renders, not for chat", body: "First renders are heavy fire-and-forget jobs and go through Kafka; revisions go to the worker directly, so its reply can stream back." },
        { title: "A failed render is an answer, not a crash", body: "The render tool returns errors instead of throwing them, so the agent reads the traceback and corrects its own scene." },
      ],
      parts: [
        { name: "apps/frontend", runs: "React and Vite, better-auth, the lesson and chat views" },
        { name: "apps/api", runs: "Express, Drizzle; mints threads and publishes tasks" },
        { name: "packages/worker", runs: "Kafka consumer and Hono server around the agent" },
        { name: "packages/agent", runs: "LangGraph agents, retrieval, PostgreSQL checkpointer" },
        { name: "packages/sandbox", runs: "Daytona sandbox image with Manim and LaTeX" },
        { name: "packages/db", runs: "Drizzle schema on PostgreSQL (Neon)" },
      ],
    },
  },
  oneStopDeployment: {
    slug: "one-stop-deployment",
    name: "One Stop Deployment",
    tagline: "One-click CI/CD for GitHub repositories",
    year: "2024",
    what: "Deploys a GitHub repository in one click and hands back a live preview URL.",
    how: "Containerised build workers run on AWS ECS and S3, build logs stream over Kafka, and a reverse proxy routes each wildcard subdomain to its deployment.",
    stack: ["TypeScript", "Node.js", "Docker", "AWS ECS", "AWS S3", "Apache Kafka"],
    links: [{ label: "Code", href: "https://github.com/jayraj-kl" }],
    images: ["one-stop-deployment"],
    media: { poster: "/work/one-stop-deployment/poster.jpg", video: "/work/one-stop-deployment/demo.mp4" },
    detail: {
      problem: "Give it a GitHub repository and it builds the site and serves it at a subdomain of its own, with the build log readable while it runs.",
      flow: [
        { title: "Register", body: "The API stores the project in PostgreSQL with a generated subdomain slug." },
        { title: "Build", body: "A deploy request queues a deployment and starts a Fargate task on AWS ECS, passing in the repository URL." },
        { title: "Upload", body: "The build container clones the repository, runs npm install and npm run build, and uploads the output to S3 under the project's ID." },
        { title: "Log", body: "Each line of build output goes to a Kafka topic, and the API consumes it into ClickHouse, where the logs endpoint reads it back." },
        { title: "Serve", body: "A reverse proxy reads the subdomain from the request, looks up the project and serves its files from S3." },
      ],
      decisions: [
        { title: "One container per build", body: "Every deployment runs in a Fargate task of its own, so builds never share a filesystem and no build server stands idle." },
        { title: "Logs as a stream", body: "The build container only produces to Kafka; the API consumes the topic in batches and writes each line to ClickHouse, keyed by deployment." },
        { title: "Routing by subdomain", body: "The proxy resolves the subdomain at request time, so a new deployment needs no DNS or proxy change." },
      ],
      parts: [
        { name: "upload-service", runs: "Express API, Prisma on PostgreSQL, ECS task launcher, Kafka consumer" },
        { name: "build-service", runs: "Docker image: clone, build, upload to S3, log to Kafka" },
        { name: "reverse-proxy", runs: "Express and http-proxy, subdomain to S3" },
        { name: "frontend", runs: "Next.js and shadcn/ui" },
      ],
    },
  },
  demex: {
    slug: "demex",
    name: "Demex",
    tagline: "A search engine with its own crawler",
    year: "2024",
    what: "Crawls the web, indexes what it finds and answers search queries over it.",
    how: "A robots.txt-compliant TypeScript crawler stores the link graph in PostgreSQL, and results are ranked by TF-IDF and PageRank in a Next.js interface with query completion.",
    stack: ["TypeScript", "Node.js", "PostgreSQL", "Next.js"],
    links: [{ label: "Code", href: "https://github.com/jayraj-kl/demex-engine" }],
    images: ["demex"],
    media: { poster: "/work/demex/poster.jpg", video: "/work/demex/demo.mp4" },
    detail: {
      problem: "A search engine built from the crawler up: it fetches pages, builds the link graph and ranks the results itself, with no search API underneath.",
      flow: [
        { title: "Crawl", body: "A TypeScript crawler follows robots.txt and stores each page's text and outgoing links in PostgreSQL." },
        { title: "Rank pages", body: "The indexer computes a PageRank for every page from the stored link graph." },
        { title: "Match", body: "A result must contain every term in the query, and the IDF of each term is computed when the query arrives." },
        { title: "Score", body: "Each page scores Σ(term frequency × IDF) × PageRank, and results come back 50 to a page in the Next.js interface." },
      ],
      decisions: [
        { title: "IDF at query time", body: "IDF is worked out per query rather than stored by the indexer, so it always reflects the pages crawled so far." },
        { title: "Every term required", body: "A page must contain all the query's terms, which keeps results on topic over a small index." },
        { title: "One schema for both halves", body: "The crawler and the search interface share one PostgreSQL schema through Drizzle ORM." },
      ],
      parts: [
        { name: "crawler", runs: "TypeScript crawler and PageRank indexer, Drizzle ORM" },
        { name: "demex", runs: "Next.js search interface with query completion" },
        { name: "docker-compose", runs: "PostgreSQL" },
      ],
    },
  },
  studex: {
    slug: "studex",
    name: "StudEx",
    tagline: "Tutors for core computer science subjects",
    year: "2024–2025",
    what: "Subject-specific tutors for Theory of Computation, ML, Blockchain and Cloud, answering from the course PDFs.",
    how: "OpenAI embeddings in Pinecone with LangChain retrieval sit behind a Next.js dashboard, with Prisma for persistence and React Email for mail.",
    stack: ["TypeScript", "Next.js", "LangChain", "Pinecone", "Prisma"],
    links: [{ label: "Code", href: "https://github.com/jayraj-kl/stud-ex" }],
    images: ["studex"],
    media: { poster: "/work/studex/poster.jpg", video: "/work/studex/demo.mp4" },
    detail: {
      problem: "Four subject tutors, for Theory of Computation, Machine Learning, Blockchain and Distributed Cloud Computing, that answer only from their course's textbook.",
      flow: [
        { title: "Prepare", body: "A data script splits each course PDF into chunks, embeds them with OpenAI and stores them in Pinecone." },
        { title: "Ask", body: "A signed-in student picks a tutor and asks a question." },
        { title: "Retrieve", body: "LangChain fetches the closest chunks from that tutor's course, and the model answers using only that context." },
        { title: "Answer", body: "The answer streams back into the chat." },
      ],
      decisions: [
        { title: "Answers come from the course PDF", body: "Retrieval is limited to the tutor's own textbook, so answers stay on the syllabus instead of drifting into general knowledge." },
        { title: "Accounts from the start", body: "NextAuth signs students in with email and password or Google, with users in Prisma on Neon Postgres and mail through React Email and Resend." },
      ],
      parts: [
        { name: "app", runs: "Next.js 15 App Router, shadcn/ui, NextAuth" },
        { name: "retrieval", runs: "LangChain, OpenAI embeddings, Pinecone" },
        { name: "data", runs: "Prisma on Neon Postgres" },
      ],
    },
  },
  websiteBuilder: {
    slug: "website-builder",
    name: "Website Builder",
    tagline: "Full-stack app generation in the browser",
    year: "2024",
    what: "Builds a working multi-file web app from a plain-language prompt, entirely in the browser.",
    how: "React and the WebContainer API run the generated code client-side, with an editor, a file explorer and a live preview.",
    stack: ["TypeScript", "React", "WebContainer API", "Claude API"],
    links: [{ label: "Code", href: "https://github.com/jayraj-kl/website-builder" }],
    images: ["website-builder"],
    media: { poster: "/work/website-builder/poster.jpg", video: "/work/website-builder/demo.mp4" },
    detail: {
      problem: "Describe a website in a sentence and get a running multi-file project, installed and served entirely inside the browser tab.",
      flow: [
        { title: "Template", body: "The backend's /template route asks Claude whether a React or a Node starter fits, and returns its base files." },
        { title: "Generate", body: "The /chat route sends the prompt and the template to Claude, which replies with the files to create and the commands to run." },
        { title: "Run", body: "The frontend turns the reply into build steps, writes the files into a WebContainer, and runs npm install and npm run dev there." },
        { title: "Preview", body: "The running site shows in a preview pane, beside a Monaco editor, the file tree and the terminal output." },
      ],
      decisions: [
        { title: "No server-side sandbox", body: "WebContainers run Node inside the browser, so generated code never runs on the server, and the backend only talks to Claude." },
        { title: "Cross-origin isolation", body: "The dev server sends the COEP and COOP headers that WebContainers need to run." },
      ],
      parts: [
        { name: "new-frontend", runs: "React, Vite, Monaco Editor, WebContainer API" },
        { name: "backend", runs: "Express and the Anthropic SDK" },
      ],
    },
  },
  mobileAppBuilder: {
    slug: "mobile-app-builder",
    name: "Mobile App Builder",
    tagline: "A mobile app from a sentence",
    year: "2025",
    what: "Writes a React Native app from a plain-language description, runs its installs and opens it in a browser code editor.",
    how: "A worker streams Claude's reply, parses out file writes and shell commands as they arrive and applies them to a code-server workspace, logging each step in PostgreSQL while Redis maps projects to workspaces.",
    stack: ["TypeScript", "React", "Claude API", "PostgreSQL", "Redis", "Docker"],
    links: [{ label: "Code", href: "https://github.com/jayraj-kl/mobile-app-builder" }],
    images: ["mobile-app-builder"],
    media: { poster: "/work/mobile-app-builder/poster.jpg", video: "/work/mobile-app-builder/demo.mp4" },
    detail: {
      problem: "Describe a mobile app in a sentence; it writes the React Native project, installs its packages and opens it in a code editor in the browser.",
      flow: [
        { title: "Prompt", body: "The worker sends the whole conversation to Claude and streams the reply." },
        { title: "Parse", body: "As the reply streams, a parser picks out file writes and shell commands, such as npm install, from its action tags." },
        { title: "Apply", body: "Each file is written into the project's workspace and each command runs there, and every step is stored as an action in PostgreSQL." },
        { title: "Open", body: "The workspace is mounted into a code-server container, so the project opens in VS Code in the browser; a follow-up prompt runs the same loop." },
      ],
      decisions: [
        { title: "Act while the reply streams", body: "Files and commands are applied as soon as their tags close, so the build is under way before Claude finishes answering." },
        { title: "Every step is a stored action", body: "Each write and command is a row in PostgreSQL, so the interface can show the build step by step and replay it." },
        { title: "Redis maps projects to workspaces", body: "Redis records which workspace holds each project, so a project's next prompt lands where its files are." },
      ],
      parts: [
        { name: "frontend", runs: "React, Vite, Tailwind CSS, Motion" },
        { name: "backend", runs: "Express, Drizzle ORM, PostgreSQL, Redis" },
        { name: "worker", runs: "Express, Anthropic SDK, the action parser" },
        { name: "docker", runs: "code-server with Node 22" },
      ],
    },
  },
  questfest: {
    slug: "questfest",
    name: "QuestFest",
    tagline: "Live quizzes over WebSockets",
    year: "2024–2025",
    what: "A host opens a room, players join with a six-digit code and answer timed questions together, with a live leaderboard after each one.",
    how: "A Socket.IO server holds the quiz state and scores each answer by speed, and a Hono API with Prisma on MongoDB stores the quizzes behind a React interface.",
    stack: ["TypeScript", "React", "Node.js", "Socket.IO", "MongoDB", "Prisma"],
    links: [{ label: "Code", href: "https://github.com/jayraj-kl/final-RealTimeQuiz-websocket" }],
    images: ["questfest"],
    media: { poster: "/work/questfest/poster.jpg", video: "/work/questfest/demo.mp4" },
    detail: {
      problem: "A live quiz for one room: a host runs timed questions, and players on their phones answer together, with a leaderboard after each question.",
      flow: [
        { title: "Host", body: "The host opens a room from the admin view; quizzes and questions are stored through a Hono API with Prisma on MongoDB." },
        { title: "Join", body: "Players join with the room's six-digit code over Socket.IO and wait for the host to start." },
        { title: "Answer", body: "Each question runs for 20 seconds, and only a player's first answer counts." },
        { title: "Rank", body: "The top 20 show on a leaderboard after every question, and the final standings are written to a CSV file." },
      ],
      decisions: [
        { title: "Speed counts", body: "A correct answer earns 1,000 points, falling linearly to 500 at the end of the 20-second window." },
        { title: "Live state apart from stored quizzes", body: "The Socket.IO server holds rooms, players and scores in memory, while the quizzes themselves live behind a separate serverless API." },
      ],
      parts: [
        { name: "socket-backend", runs: "Node.js, Express, Socket.IO: rooms, timing, scoring" },
        { name: "serverless-quiz-backend", runs: "Hono, Prisma on MongoDB" },
        { name: "frontend", runs: "React, Tailwind CSS, shadcn/ui" },
      ],
    },
  },
  adaTwin: {
    slug: "ada-twin",
    name: "AdaTwin",
    tagline: "A factory's twin, run by a crew of AI agents",
    year: "2026",
    what: "Turns 360° photos of a factory floor into a walkable 3D twin, runs a simulated shift on it with a crew of AI agents, and shows which changes would make the plant ship more.",
    how: "A deterministic discrete-event simulation measures the Gemini crew against standard rules over many simulated days, and every change is tried on a copy of the twin before it can be applied.",
    stack: ["TypeScript", "React", "Hono", "Gemini API", "Google ADK", "PostgreSQL", "Cloudflare Workers", "Docker"],
    links: [
      { label: "Code", href: "https://github.com/jayraj-kl/ada-twin" },
      { label: "Live site", href: "https://ada-twin.vercel.app" },
    ],
    images: ["ada-twin"],
    media: { poster: "/work/ada-twin/poster.jpg", video: "/work/ada-twin/demo.mp4" },
    // The result and the organisers are from their email of 5 Dec 2026 (Hack2skill, for Google
    // DeepMind and Google Cloud); the format and dates from the public listings of the event.
    recognition: {
      rank: "Top 20 finalist",
      event: "Startup Buildathon India 2026",
      by: "Google DeepMind × Google Cloud",
      stage: "Grand Finale",
      venue: "Google, Bengaluru",
      date: "12/2026",
      href: "https://hack2skill.com/event/startupbuildathon2026",
      about:
        "A national programme from Google DeepMind and Google Cloud, run with Hack2skill, Nasscom and Headstart, for founders building AI products in India. Teams had two days to build a working product, and were judged on how far it could go as a startup as well as how it was built.",
      path: [
        { title: "City round", body: "A two-day build in one of 10 Indian cities, from 20 November 2026." },
        { title: "Regional showcase", body: "Teams from the city rounds presented again at one of three regional showcases." },
        {
          title: "Grand Finale",
          body: "20 teams presented at Google's office in Bengaluru on 2 December 2026, and the jury picked a Top 10 from them. AdaTwin was one of the 20.",
          reached: true,
        },
      ],
    },
    detail: {
      problem: "A plant manager weighing whether to move machines, add a shift or buy equipment can test the change on a twin of their own floor, and see it measured fairly, before anything moves.",
      flow: [
        { title: "Capture", body: "360° panoramas of the floor are uploaded, and World Labs Marble turns them into a walkable 3D world, drawn in the browser as Gaussian splats." },
        { title: "Twin", body: "The machines and the material flow between them: Gemini drafts the flow from a description, finds the machines in the photos and reads their figures from the plant's documents." },
        { title: "Shift", body: "The scenario is written in plain words (a heatwave, a rush order, staff off sick), and a crew of a planner, technicians and a supervisor, each with a personality, is put on it." },
        { title: "Run & redesign", body: "The API streams the shift to the page as the agents decide. The crew is compared with standard rules over many simulated days, and picked changes run as a trial on a copy of the twin." },
        { title: "Results", body: "Applied changes are ranked by how much more the plant ships, and Nano Banana draws them into photos of the plant." },
      ],
      decisions: [
        { title: "Same seed, same days", body: "Every source, machine and unit draws from its own seeded random stream, so changing one part of the plant leaves the rest of its luck as it was, and two runs on one seed meet the same arrivals and breakdowns." },
        { title: "Citations checked without a model", body: "A figure read from a document cites its page and passage, and plain text matching confirms the passage is there and states the value, so the same claim always gets the same verdict." },
        { title: "Only tested changes apply", body: "A picked change runs on a copy of the twin first; only changes that have been through a trial can be applied to the twin itself." },
        { title: "One API, two runtimes", body: "The Hono API runs on Node locally and on Cloudflare Workers in production, with Neon for Postgres and R2 for files." },
      ],
      parts: [
        { name: "apps/frontend", runs: "React 19, Vite, Tailwind 4, Gaussian splats on three.js; in English, Hindi and Kannada" },
        { name: "apps/api", runs: "Hono and Better Auth, on Node or Cloudflare Workers" },
        { name: "packages/sim", runs: "The discrete-event simulation: machines, buffers, breakdowns, wear, repairs, crews" },
        { name: "packages/agent", runs: "The crew and single-purpose agents, on Google ADK and the Gemini API" },
        { name: "packages/db", runs: "Drizzle on Postgres, or Neon in production" },
        { name: "packages/world", runs: "The World Labs Marble client" },
      ],
    },
  },
} satisfies Record<string, Project>;

export const PUBLICATIONS = {
  hipc2026: {
    id: "hipc2026",
    title: "Co-Adaptation over Allocation: KL-Guided Mixed-Precision Quantization-Aware Training",
    authors: [
      { name: "Shreya Mandekar" },
      { name: "Jayraj Kiran Ladkat", self: true },
      { name: "Madhura Phatak" },
      { name: "Bhavana Tiple" },
    ],
    venue: "IEEE International Conference on High Performance Computing, Data, and Analytics (HiPC)",
    venueShort: "IEEE HiPC",
    year: "2026",
    status: "Accepted poster",
    summary: "Mixed-precision quantization-aware training guided by KL divergence, favouring co-adaptation over a fixed bit allocation.",
    links: [
      {
        label: "Acceptance proof",
        href: "https://drive.google.com/file/d/1wYned37BXW-kTc7B7jNQFcwUzh66sxkG/view?usp=sharing",
      },
    ],
    image: "pub-hipc2026",
    figure: "/papers/hipc2026.jpg",
  },
  icbds2025: {
    id: "icbds2025",
    title: "Real-World Scalability of PostgreSQL: Practical Techniques Use Case Study",
    authors: [
      { name: "Jayraj Kiran Ladkat", self: true },
      { name: "Pranati Waghodekar" },
    ],
    venue: "IEEE International Conference on Blockchain and Distributed Systems Security (ICBDS)",
    venueShort: "IEEE ICBDS",
    year: "2025",
    status: "Published",
    summary: "A use-case study of practical techniques for scaling PostgreSQL in real-world systems.",
    links: [
      {
        label: "IEEE Xplore 11377486",
        href: "https://ieeexplore.ieee.org/document/11377486/",
      },
    ],
    bibtex: `@inproceedings{ladkat2025postgresql,
  author    = {Ladkat, Jayraj Kiran and Waghodekar, Pranati},
  title     = {Real-World Scalability of {PostgreSQL}: Practical Techniques Use Case Study},
  booktitle = {IEEE International Conference on Blockchain and Distributed Systems Security (ICBDS)},
  year      = {2025},
  url       = {https://ieeexplore.ieee.org/document/11377486/}
}`,
    image: "pub-icbds2025",
    figure: "/papers/icbds2025.jpg",
  },
} satisfies Record<string, Publication>;

// Every project, newest first: the order of /projects. Each content set picks its own subset
// and its three featured projects.
export const ALL_PROJECTS: Project[] = [
  PROJECTS.dexterio,
  PROJECTS.adaTwin,
  PROJECTS.mobileAppBuilder,
  PROJECTS.questfest,
  PROJECTS.studex,
  PROJECTS.websiteBuilder,
  PROJECTS.demex,
  PROJECTS.oneStopDeployment,
];
