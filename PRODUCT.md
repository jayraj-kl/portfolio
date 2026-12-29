# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: software-engineering hiring managers and recruiters, often reading on a phone after following a link from a CV, LinkedIn or a job application. Their job is to judge, fast, whether Jayraj builds AI systems end to end and can ship working software.

Secondary: research leads and labs, usually on a laptop, judging the same through papers and research experience (the `/research` content set).

The action both take is to get in touch: copy the email, open the CV or résumé, or follow GitHub, LinkedIn or X.

## Product Purpose

Jayraj Ladkat's personal portfolio. It makes the case that he builds AI systems end to end, from agent pipelines to the infrastructure they run on, and turns that case into an email or a CV download. Success is a hiring manager reaching out after seeing the work.

## Positioning

Proof over claims: real employers and venues, how each system is built, papers with venues and IDs, the live GitHub contribution graph, and 30-second product demos rebuilt from each project's real UI. Nothing on the site is a claim the content files cannot back.

## Operating Context

- Two content sets share one design: `sde` (engineering hiring, the default at `/`, set in `lib/content/config.ts`) and `research`, each also served at `/sde` and `/research`.
- Visitors arrive cold, usually from a CV or a profile link, and skim on a phone before deciding whether to read further.
- Each project links to its GitHub repository; the repos carry the same demo video in `assets/demo.mp4`.

## Capabilities and Constraints

- Next.js 16 App Router, React 19, Tailwind 4, motion, next-themes (light and dark).
- Facts come only from `lib/content/` (`shared.ts`, `sde.ts`, `research.ts`); copy is not invented elsewhere.
- Project detail copy beyond the current what/how sentences is drafted from each project's code and README and then edited by Jayraj (confirmed 2026-12-06); it states only what the code shows.
- Load smoothness is a hard constraint: transform/opacity-only motion, no stylesheets inserted at runtime, a staged load order (`lib/load-order.ts`).
- `/gre` is a private tracker: never linked, listed or shown anywhere on the site.
- `/goals` is private: never linked, listed or shown anywhere on the site.

## Brand Commitments

- Name and wordmark: Jayraj Ladkat, "JAYRAJ".
- The established home page world in code (`components/home/`): a single narrow proof column in a halftone, line-screen print world, hatched gutters, hairline frame, the glass work (notch, dock, footer slab, segmented filter), the liquid-metal rim, full-colour stack logos in light theme.
- The home hero stays as it is: the dot-matrix bust, the name line with clock, the headline. Nothing is added over or around it.

## Evidence on Hand

- Demo videos and poster frames for Mobile App Builder, Website Builder, StudEx, Demex and QuestFest in `public/work/<slug>/` (30 s, 1080p, with sound and burned-in captions; each poster is a screenshot of the app's own landing page).
- Dexterio and One Stop Deployment have no demo video or poster yet; their cards use generated halftone placeholders.
- Papers: IEEE HiPC 2026 (accepted poster), IEEE ICBDS 2025 (published, IEEE Xplore 11377486), with figures in `public/papers/`.
- Employer and venue logos in `public/logos/` (Elixir AI's is missing).
- No testimonials, user counts, benchmarks or revenue figures exist; none may be invented.

## Product Principles

1. Engineering hiring comes first: every surface answers "can he build and ship this?" before anything else.
2. Show the working thing: a demo, the architecture, the source, within one screen of each other.
3. Facts only from the content files and the projects' own code.
4. Fast and smooth on a phone matters more than any effect.
