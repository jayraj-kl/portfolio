"use client";

import { useEffect, useId, useRef, useState } from "react";
import { whenNear } from "@/hooks/use-near";
import { loadKernel, text } from "./hairline-figure";
import styles from "./home.module.css";

// A hairline figure that is played rather than looked at. It mounts like HairlineFigure, from
// public/hairline/<name>.js on the package's kernel, and adds what a game needs: the stage takes
// focus and keys, touch on it steers instead of scrolling (when the figure asks), and the
// figure's read-out is announced as its score line. The score, the hint and Reset sit in a small
// panel behind an info button in the stage's corner, so the page shows the figure, not its
// controls: hovering the button or the panel shows it, focus shows it, and a tap pins it open.
//
// A game figure declares `play` beside the usual fields:
//   play: { keys: "← → ↑ ↓ to tip", touch: "Swipe to tip", action: "none" | "manipulation" }
// `keys` is the hint for a keyboard, `touch` the hint for a finger, `action` the stage's
// touch-action (default "none": the figure owns every gesture on it). mount() may return a
// `reset()` beside set() and destroy(); the Reset button calls it.

type Read = { textContent: string | null };
type Handle = { set(value: number): void; destroy(): void; reset?(): void };
type Play = { keys: string; touch: string; action?: "none" | "manipulation" | "pan-y" };
type Figure = {
  name: string;
  means: string;
  range: [number, number, number];
  play?: Play;
  mount(host: { stage: HTMLElement; svg: SVGSVGElement; read: Read }, value: number): Handle;
};

export function HairlineGame({
  name,
  title,
  className,
}: {
  name: string;
  title: string;
  /** Where the game sits in its section: placement only; the game draws the rest. */
  className?: string;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const status = useRef<HTMLSpanElement>(null);
  const live = useRef<HTMLSpanElement>(null);
  const info = useRef<HTMLDivElement>(null);
  const handle = useRef<Handle | null>(null);
  const hintId = useId();
  const panelId = useId();
  const [pinned, setPinned] = useState(false);
  const [play, setPlay] = useState<Play | null>(null);
  const [failed, setFailed] = useState(false);
  const [touch] = useState(() => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches);

  useEffect(() => {
    const host = stage.current;
    if (!host) return;
    let cancelled = false;
    let unbind = () => {};
    let quiet: ReturnType<typeof setTimeout> | undefined;

    const cancelNear = whenNear(host, () => {
      Promise.all([loadKernel(), text(`/hairline/${name}.js`)])
        .then(([HL, src]) => {
          if (cancelled) return;
          let figure: Figure | null = null;
          new Function("HL", "hairline", src)(HL, (f: Figure) => {
            figure = f;
          });
          if (!figure) throw new Error(`hairline: ${name} did not register`);
          const fig: Figure = figure;
          HL.inject(document);
          host.setAttribute("data-hairline", fig.name);
          host.setAttribute("aria-label", `${title}. ${fig.means}`);
          // Until the stage is tapped or focused, a finger on it still scrolls the page; once it
          // is, the figure gets the gestures it asked for, until focus moves away.
          const action = fig.play?.action ?? "none";
          host.style.touchAction = "pan-y";
          const engage = () => (host.style.touchAction = action);
          const release = () => (host.style.touchAction = "pan-y");
          host.addEventListener("focus", engage);
          host.addEventListener("blur", release);
          unbind = () => {
            host.removeEventListener("focus", engage);
            host.removeEventListener("blur", release);
          };
          const svg = HL.mk("svg", { viewBox: "0 0 400 320", "aria-hidden": "true" }, host);
          const read: Read = {
            get textContent() {
              return status.current?.textContent ?? null;
            },
            // Shown in the panel at once; announced only once it has held still for a moment, so
            // a running timer is never read out tick by tick.
            set textContent(value) {
              const v = value == null ? "" : String(value);
              if (status.current) status.current.textContent = v;
              clearTimeout(quiet);
              quiet = setTimeout(() => {
                if (live.current) live.current.textContent = v;
              }, 1200);
            },
          };
          handle.current = fig.mount({ stage: host, svg, read }, fig.range[1]);
          setPlay(fig.play ?? { keys: "", touch: "" });
        })
        .catch((err) => {
          console.error(err);
          if (!cancelled) setFailed(true);
        });
    });

    return () => {
      cancelled = true;
      cancelNear();
      unbind();
      clearTimeout(quiet);
      handle.current?.destroy();
      handle.current = null;
      host.replaceChildren();
    };
  }, [name, title]);

  // A pinned panel closes on Escape or on a press anywhere outside it.
  useEffect(() => {
    if (!pinned) return;
    const away = (e: PointerEvent) => {
      if (!info.current?.contains(e.target as Node)) setPinned(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPinned(false);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [pinned]);

  const hint = play ? (touch ? play.touch : play.keys) : "";

  return (
    <figure className={`${styles.gameFig} ${className ?? ""}`}>
      <div
        ref={stage}
        className={styles.gameStage}
        tabIndex={0}
        role="application"
        aria-roledescription="game"
        aria-describedby={hintId}
      />
      <span ref={live} className={styles.srOnly} aria-live="polite" />
      <div
        ref={info}
        className={styles.gameInfo}
        data-open={pinned || undefined}
        onKeyDown={(e) => {
          // Escape hides the panel while focus is in it, as well as unpinning it.
          if (e.key === "Escape") {
            setPinned(false);
            (document.activeElement as HTMLElement | null)?.blur();
          }
        }}
      >
        <button
          type="button"
          className={styles.gameInfoButton}
          aria-expanded={pinned}
          aria-controls={panelId}
          aria-label={`${title}: how to play`}
          onClick={() => setPinned((p) => !p)}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="8" cy="8" r="7" />
            <path d="M8 7.2v4.3" />
            <circle className={styles.gameInfoDot} cx="8" cy="4.7" r="0.6" />
          </svg>
        </button>
        <div id={panelId} className={styles.gamePanel} role="group" aria-label={`${title} controls`}>
          <div className={styles.gamePanelCard}>
            <span className={styles.gamePanelHead}>
              <span className={styles.gamePanelTitle}>{title}</span>
              <span ref={status} className={styles.gameStatus} />
            </span>
            <span id={hintId} className={styles.gameHint}>
              {failed ? "This game didn't load." : hint}
            </span>
            <button
              type="button"
              className={`${styles.gameReset} ${styles.press}`}
              onClick={() => {
                handle.current?.reset?.();
                stage.current?.focus({ preventScroll: true });
              }}
              disabled={!play}
            >
              Reset
            </button>
          </div>
        </div>
      </div>
    </figure>
  );
}
