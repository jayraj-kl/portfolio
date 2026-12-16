"use client";

import { ArrowRight, ArrowUpRight, Pause, Play } from "lucide-react";
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from "motion/react";
import Link from "next/link";
import {
  ViewTransition,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent as ReactFocusEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import Image from "next/image";
import type { Recognition } from "@/lib/content";
import { claim, release, tryPlay } from "./demo-store";
import { Seal } from "./seal";
import { Still } from "./still";
import styles from "./home.module.css";
import sheet from "./sheet.module.css";

export type WorkItem = {
  slug: string;
  name: string;
  tagline: string;
  year: string;
  stack: string[];
  link: { label: string; href: string } | null;
  categories: string[];
  poster: string | null;
  video: string | null;
  label: string;
  recognition: Recognition | null;
};

const EXPO_OUT = [0.16, 1, 0.3, 1] as const;

export const projectHref = (slug: string) => `/projects/${slug}`;

// The poster and the frame it travels in when a project's page opens: the same name on both
// pages lets the browser carry it from the row to the top of the project's page.
export const morphName = (slug: string) => `project-${slug}`;

/** The poster at rest, the demo over it while it plays. One per row. */
function RowMedia({
  item,
  active,
  eager,
}: {
  item: WorkItem;
  /** Under the pointer or keyboard focus: the reader asked for it, so it plays. */
  active: boolean;
  eager: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const hasVideo = Boolean(item.video) && !failed;

  // Under the pointer it plays; otherwise it pauses where it is, so coming back to it carries on
  // from the same moment rather than the start.
  useEffect(() => {
    const v = ref.current;
    if (!v || !hasVideo) return;
    if (active) {
      void tryPlay(v);
    } else if (!v.paused) {
      v.pause();
    }
  }, [active, hasVideo]);

  useEffect(() => {
    const v = ref.current;
    return () => {
      if (v) release(v);
    };
  }, []);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) void tryPlay(v);
    else v.pause();
  };

  return (
    <div className={`${sheet.media} ${playing ? sheet.mediaPlaying : ""}`}>
      <ViewTransition name={morphName(item.slug)} share="morph" default="none">
        <div className={sheet.frame}>
          {/* The real frame from the demo, in its own colours; the halftone only stands in
              for a project with no picture yet. */}
          {item.poster ? (
            <Image
              src={item.poster}
              alt={item.label}
              fill
              sizes="(max-width: 640px) 100vw, 268px"
              // The first rows are on the first screen; the rest load as they come near.
              loading={eager ? "eager" : "lazy"}
              className={`${sheet.still} ${sheet.poster}`}
            />
          ) : (
            <Still
              source={{ kind: "project", slug: item.slug }}
              src={null}
              label={item.label}
              className={sheet.still}
            />
          )}
          {hasVideo ? (
            <video
              ref={ref}
              className={sheet.video}
              src={item.video ?? undefined}
              muted
              loop
              playsInline
              preload="metadata"
              aria-hidden="true"
              tabIndex={-1}
              onPlay={(e) => {
                claim(e.currentTarget);
                setPlaying(true);
              }}
              onPause={() => setPlaying(false)}
              onError={() => setFailed(true)}
            />
          ) : null}
        </div>
      </ViewTransition>
      {hasVideo ? (
        <button
          type="button"
          className={sheet.chip}
          data-on={playing || undefined}
          aria-label={playing ? `Pause the ${item.name} demo` : `Play the ${item.name} demo`}
          onClick={toggle}
        >
          {playing ? (
            <Pause size={12} strokeWidth={2} aria-hidden="true" />
          ) : (
            <Play size={12} strokeWidth={2} aria-hidden="true" />
          )}
          <span>{playing ? "Playing" : "Demo"}</span>
        </button>
      ) : (
        <span className={`${sheet.chip} ${sheet.chipQuiet}`}>No demo yet</span>
      )}
    </div>
  );
}

function Row({
  item,
  index,
  active,
  eager,
  onHover,
}: {
  item: WorkItem;
  index: number;
  active: boolean;
  eager: boolean;
  /** The row reports the pointer (or keyboard focus) arriving and leaving. */
  onHover: (on: boolean) => void;
}) {
  return (
    <article
      className={sheet.row}
      // A mouse only: a touch has no hover, and its tap on the poster's chip plays instead.
      onPointerEnter={(e: ReactPointerEvent) => e.pointerType === "mouse" && onHover(true)}
      onPointerLeave={(e: ReactPointerEvent) => e.pointerType === "mouse" && onHover(false)}
      onFocus={() => onHover(true)}
      onBlur={(e: ReactFocusEvent) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onHover(false);
      }}
    >
      <RowMedia item={item} active={active} eager={eager} />
      <div className={sheet.body}>
        <p className={sheet.frameNo}>
          <span>{String(index + 1).padStart(2, "0")}</span>
          <span aria-hidden="true">·</span>
          <span>{item.year}</span>
        </p>
        <h3 className={sheet.name}>
          {/* The whole row opens the project; this link's hit area is stretched over it. */}
          <Link className={sheet.open} href={projectHref(item.slug)}>
            {item.name}
          </Link>
        </h3>
        <p className={sheet.tagline}>{item.tagline}</p>
        <p className={sheet.meta}>
          <span className={sheet.stack}>{item.stack.slice(0, 3).join(" · ")}</span>
          {item.link ? (
            <a className={sheet.source} href={item.link.href} target="_blank" rel="noreferrer">
              Code
              <ArrowUpRight size={12} strokeWidth={1.75} aria-hidden="true" />
            </a>
          ) : null}
        </p>
      </div>
      <span className={sheet.arrow} aria-hidden="true">
        <ArrowRight size={18} strokeWidth={1.5} />
      </span>
      {item.recognition ? <Seal recognition={item.recognition} /> : null}
    </article>
  );
}

/**
 * The proof sheet: one ruled row per project, poster beside its spec. Every row opens its own
 * page. A demo plays while the pointer (or keyboard focus) is on its row, and pauses where it is
 * when it leaves, so coming back carries on from the same moment. Muted: sound is for the
 * project's own page.
 */
export function ProofSheet({
  items,
  categories,
  label,
}: {
  items: WorkItem[];
  /** Stack filters; none for a short list. */
  categories?: string[];
  label: string;
}) {
  const [filter, setFilter] = useState("All");
  const [active, setActive] = useState<string | null>(null);

  const shown = useMemo(
    () => (filter === "All" ? items : items.filter((p) => p.categories.includes(filter))),
    [filter, items],
  );

  const tabs = categories?.length ? ["All", ...categories] : [];
  const countFor = (t: string) =>
    t === "All" ? items.length : items.filter((p) => p.categories.includes(t)).length;

  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.6, ease: EXPO_OUT }}>
      {tabs.length ? (
        <div className={`${styles.filters} ${sheet.filters}`} role="group" aria-label="Filter projects by stack">
          {tabs.map((t) => (
            <button
              key={t}
              type="button"
              className={styles.filter}
              aria-pressed={filter === t}
              onClick={() => setFilter(t)}
            >
              {/* One thumb, shared across the segments: it travels from the old choice to the new. */}
              {filter === t ? (
                <motion.span
                  layoutId="work-filter-thumb"
                  className={styles.filterThumb}
                  transition={{ type: "spring", bounce: 0, duration: 0.35 }}
                  aria-hidden="true"
                />
              ) : null}
              <span className={styles.filterText}>
                {t}
                <span className={styles.filterCount}>{countFor(t)}</span>
              </span>
            </button>
          ))}
          <span className="sr-only" role="status" aria-live="polite">
            {`${shown.length} of ${items.length} projects shown`}
          </span>
        </div>
      ) : null}

      <LayoutGroup>
        <ul className={sheet.list} aria-label={label}>
          <AnimatePresence mode="popLayout" initial={false}>
            {shown.map((p, i) => (
              <motion.li
                layout="position"
                key={p.slug}
                data-slug={p.slug}
                // The command palette jumps here.
                id={`work-${p.slug}`}
                tabIndex={-1}
                className={sheet.item}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.2, ease: EXPO_OUT } }}
              >
                <Row
                  item={p}
                  index={items.indexOf(p)}
                  active={active === p.slug}
                  eager={i < 2}
                  onHover={(on) => setActive((cur) => (on ? p.slug : cur === p.slug ? null : cur))}
                />
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      </LayoutGroup>
    </MotionConfig>
  );
}
