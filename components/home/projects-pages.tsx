import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { ALL_PROJECTS, getContent, type Project, type Recognition } from "@/lib/content";
import { month } from "./dates";
import { DemoPlayer } from "./demo-player";
import { SiteFooter } from "./footer";
import { Ext, PAGE_STYLE, PAPER_SHADER_STYLE, Row } from "./home-page";
import { PressFeedback } from "./interactive";
import { Notch } from "./notch";
import { INTRO_ID, type NotchSection } from "./notch-sections";
import { PaletteHost } from "./palette-host";
import type { PaletteData, PaletteTarget } from "./palette-items";
import { Dock, ProjectStack } from "./parts";
import { publicFile, stackLogos, toWorkItem, usedCategories } from "./project-items";
import { Seal } from "./seal";
import { ProofSheet } from "./work";
import styles from "./home.module.css";
import sheet from "./sheet.module.css";

const FOOTER_SCENE_ALT = "Night City at golden hour, from Cyberpunk: Edgerunners";

const workTargets = (): PaletteTarget[] =>
  ALL_PROJECTS.map((p) => ({ id: `work-${p.slug}`, label: p.name, hint: p.year, keywords: [p.tagline, ...p.stack] }));

/** The plate every projects page sits on: the home page's frame, notch, palette and footer. */
function Plate({
  sections,
  paletteWork,
  children,
}: {
  sections: NotchSection[];
  paletteWork: PaletteTarget[];
  children: ReactNode;
}) {
  const { content: c, shared } = getContent();
  const footerScene = publicFile("home/footer-landscape.jpg");
  const allSections: NotchSection[] = [{ id: INTRO_ID, label: "Intro" }, ...sections];
  const paletteData: PaletteData = {
    sections: allSections,
    work: paletteWork,
    papers: [],
    email: shared.email,
    cv: c.cv,
    socials: shared.socials,
    otherProfile: { label: "Go to the home page", href: "/" },
  };

  return (
    <div data-home-root className={styles.root}>
      <style>{PAGE_STYLE}</style>
      <style data-paper-shader="">{PAPER_SHADER_STYLE}</style>
      <a href="#main" className={styles.skip}>
        Skip to content
      </a>
      <main id="main" tabIndex={-1}>
        <Row rowClass={`${styles.bandRow} ${styles.topBand}`} cellClass={styles.band}>
          {null}
        </Row>
        {children}
      </main>
      <SiteFooter
        name={shared.name}
        fullName={shared.fullName}
        location={shared.location}
        timeZone={shared.timeZone}
        socials={shared.socials}
        scene={footerScene ? { src: footerScene, alt: FOOTER_SCENE_ALT } : null}
        dock={<Dock />}
      />
      <Notch sections={allSections} />
      <PaletteHost data={paletteData} />
      <PressFeedback />
    </div>
  );
}

/** /projects: the whole proof sheet. */
export function ProjectsIndex() {
  const { shared } = getContent();
  const items = ALL_PROJECTS.map(toWorkItem);
  return (
    <Plate sections={[]} paletteWork={workTargets()}>
      <Row cellClass={sheet.plain}>
        <header>
          <Link className={sheet.back} href="/">
            <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />
            {shared.name}
          </Link>
          <h1 className={sheet.title}>
            Projects <span className={sheet.titleCount}>/ {String(items.length).padStart(2, "0")}</span>
          </h1>
          <p className={sheet.lede}>
            AI systems end to end, from agent pipelines and app builders to search and the infrastructure they run on.
            Each one plays a short demo from its real interface and opens to how it is built.
          </p>
        </header>
        {/* The sheet starts in the head's band, so its first rows are on the first screen. */}
        <div className={sheet.sheetStart}>
          <ProofSheet items={items} categories={usedCategories(items)} label="Every project" />
        </div>
      </Row>
    </Plate>
  );
}

/** A project's honour: the seal, what the competition was, and how far the project went in it. */
function Honour({ r }: { r: Recognition }) {
  return (
    <Row id="recognition" label="Recognition">
      <div className={sheet.honour}>
        <Seal recognition={r} inline />
        <div>
          <h3 className={sheet.honourHead}>
            {r.rank} at the {r.event}
          </h3>
          <p className={sheet.honourMeta}>
            {r.by} · {r.stage}, {r.venue} · {month(r.date)}
          </p>
        </div>
      </div>
      <div className={sheet.summary}>
        <p className={styles.grey}>{r.about}</p>
      </div>
      <ol className={`${sheet.steps} ${sheet.honourPath}`}>
        {r.path.map((s) => (
          <li key={s.title} className={sheet.step}>
            <div>
              <h4 className={sheet.stepTitle}>
                {s.title}
                {s.reached ? <span className={sheet.reached}>AdaTwin · {r.rank}</span> : null}
              </h4>
              <p className={sheet.stepBody}>{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className={sheet.linksRow}>
        <Ext href={r.href}>The competition on Hack2skill</Ext>
      </div>
    </Row>
  );
}

export function projectBySlug(slug: string) {
  return ALL_PROJECTS.find((p) => p.slug === slug) ?? null;
}

/** /projects/[slug]: one project, demo first, then how it is built. */
export function ProjectPage({ project: p }: { project: Project }) {
  const item = toWorkItem(p);
  const d = p.detail;
  const i = ALL_PROJECTS.indexOf(p);
  const prev = ALL_PROJECTS[(i - 1 + ALL_PROJECTS.length) % ALL_PROJECTS.length];
  const next = ALL_PROJECTS[(i + 1) % ALL_PROJECTS.length];
  const code = p.links[0];

  const sections: NotchSection[] = [
    { id: "about", label: "What it does" },
    ...(p.recognition ? [{ id: "recognition", label: "Recognition" }] : []),
    ...(d ? [{ id: "how", label: "How it works" }, { id: "decisions", label: "Decisions" }] : []),
    { id: "stack", label: "Stack" },
  ];

  return (
    <Plate sections={sections} paletteWork={[]}>
      <Row cellClass={sheet.plain}>
        <header>
          <nav className={sheet.crumbs} aria-label="Breadcrumb">
            <Link className={sheet.back} href="/projects">
              <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />
              All projects
            </Link>
          </nav>
          <h1 className={sheet.title}>{p.name}</h1>
          <p className={sheet.tagline2}>{p.tagline}</p>
          <DemoPlayer slug={p.slug} name={p.name} poster={item.poster} video={item.video} label={item.label} />
          <dl className={sheet.facts}>
            <div className={sheet.fact}>
              <dt className={sheet.factLabel}>Year</dt>
              <dd className={`${sheet.factValue} ${styles.tabular}`}>{p.year}</dd>
            </div>
            <div className={sheet.fact}>
              <dt className={sheet.factLabel}>Kind</dt>
              <dd className={sheet.factValue}>{item.categories.join(" / ") || "Build"}</dd>
            </div>
            <div className={sheet.fact}>
              <dt className={sheet.factLabel}>Source</dt>
              <dd className={sheet.factValue}>
                {code ? <Ext href={code.href}>{code.href.replace(/^https?:\/\/(www\.)?/, "")}</Ext> : "Private"}
              </dd>
            </div>
          </dl>
        </header>
      </Row>

      <Row id="about" label="What it does">
        <p className={sheet.problem}>{d?.problem ?? p.what}</p>
        <div className={sheet.summary}>
          <p className={styles.grey}>{p.how}</p>
        </div>
      </Row>

      {p.recognition ? <Honour r={p.recognition} /> : null}

      {d ? (
        <Row id="how" label="How it works">
          <ol className={sheet.steps}>
            {d.flow.map((s) => (
              <li key={s.title} className={sheet.step}>
                <div>
                  <h3 className={sheet.stepTitle}>{s.title}</h3>
                  <p className={sheet.stepBody}>{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <h3 className={styles.subLabel}>Built from</h3>
          <dl className={sheet.parts}>
            {d.parts.map((part) => (
              <div key={part.name}>
                <dt>{part.name}</dt>
                <dd>{part.runs}</dd>
              </div>
            ))}
          </dl>
        </Row>
      ) : null}

      {d ? (
        <Row id="decisions" label="Decisions">
          <ul className={sheet.decisions}>
            {d.decisions.map((x) => (
              <li key={x.title}>
                <h3 className={sheet.decisionTitle}>{x.title}</h3>
                <p className={sheet.decisionBody}>{x.body}</p>
              </li>
            ))}
          </ul>
        </Row>
      ) : null}

      <Row id="stack" label="Stack">
        <ProjectStack items={stackLogos(p.stack)} />
        {p.links.length ? (
          <div className={sheet.linksRow}>
            {p.links.map((l) => (
              <Ext key={l.href} href={l.href}>
                {l.label === "Code" ? "Read the code on GitHub" : l.label}
              </Ext>
            ))}
          </div>
        ) : null}
      </Row>

      <Row cellClass={sheet.plain}>
        <nav className={sheet.pager} aria-label="More projects">
          <Link className={sheet.pagerLink} href={`/projects/${prev.slug}`}>
            <span className={sheet.pagerDir}>
              <ArrowLeft size={12} strokeWidth={1.75} aria-hidden="true" />
              Previous
            </span>
            <span className={sheet.pagerName}>{prev.name}</span>
          </Link>
          <Link className={sheet.pagerLink} href={`/projects/${next.slug}`}>
            <span className={sheet.pagerDir}>
              Next
              <ArrowRight size={12} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className={sheet.pagerName}>{next.name}</span>
          </Link>
        </nav>
      </Row>
    </Plate>
  );
}
