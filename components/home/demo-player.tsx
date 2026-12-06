"use client";

import { ViewTransition, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { claim, holdAutoplay, mayAutoplay, release, tryPlay } from "./demo-store";
import Image from "next/image";
import { Still } from "./still";
import { morphName } from "./work";
import sheet from "./sheet.module.css";

/**
 * A project page's demo: the poster grows into this frame from the row that opened it, and the
 * clip plays, with its sound, while at least half of it is on screen. No controls drawn over it:
 * a click (or Enter or Space) on the frame pauses it and plays it again from the same moment.
 *
 * Browsers let a page start sound only after the visitor has interacted with the site; the click
 * that opened the project counts. Arriving straight from a link elsewhere, the demo starts muted
 * and its sound comes on at the visitor's first click, tap or key press on the page.
 */
export function DemoPlayer({
  slug,
  name,
  poster,
  video,
  label,
}: {
  slug: string;
  name: string;
  poster: string | null;
  video: string | null;
  label: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  // When a press turned the sound on, so the click that follows it doesn't also pause the demo.
  const unmutedAt = useRef(0);
  const hasVideo = Boolean(video) && !failed;

  // Plays in view (unless the reader has asked for less motion), pauses out of it.
  useEffect(() => {
    const v = ref.current;
    if (!v || !hasVideo) return;

    // With sound if the browser allows it; muted rather than not at all if it doesn't.
    const start = async () => {
      if (await tryPlay(v)) return;
      if (v.muted) return;
      v.muted = true;
      await tryPlay(v);
    };

    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          if (mayAutoplay()) void start();
        } else if (!v.paused) {
          v.pause();
        }
      },
      { threshold: 0.5 },
    );
    io.observe(v);

    // The first press anywhere on the page is the visitor's say-so: the sound comes on.
    const unmute = () => {
      if (!v.muted) return;
      v.muted = false;
      unmutedAt.current = performance.now();
    };
    window.addEventListener("pointerdown", unmute, { capture: true });
    window.addEventListener("keydown", unmute, { capture: true });

    return () => {
      io.disconnect();
      window.removeEventListener("pointerdown", unmute, { capture: true });
      window.removeEventListener("keydown", unmute, { capture: true });
      release(v);
    };
  }, [hasVideo]);

  // The progress hairline follows the clip frame by frame while it plays.
  useEffect(() => {
    const v = ref.current;
    const bar = barRef.current;
    if (!v || !bar || !playing) return;
    let raf = 0;
    const tick = () => {
      if (v.duration) bar.style.transform = `scaleX(${v.currentTime / v.duration})`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    // This press only turned the sound on; the demo keeps playing.
    if (!v.paused && performance.now() - unmutedAt.current < 800) return;
    if (v.paused) {
      holdAutoplay(false);
      void tryPlay(v);
    } else {
      holdAutoplay(true);
      v.pause();
    }
  };

  return (
    <div className={`${sheet.player} ${playing ? sheet.playerOn : ""}`}>
      <ViewTransition name={morphName(slug)} share="morph" default="none">
        <div
          className={sheet.playerFrame}
          data-novideo={hasVideo ? undefined : ""}
          {...(hasVideo
            ? {
                role: "button",
                tabIndex: 0,
                "aria-label": playing ? `Pause the ${name} demo` : `Play the ${name} demo`,
                onClick: toggle,
                onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => {
                  if (e.key !== "Enter" && e.key !== " ") return;
                  e.preventDefault();
                  toggle();
                },
              }
            : {})}
        >
          {poster ? (
            <Image
              src={poster}
              alt={label}
              fill
              preload
              sizes="(max-width: 760px) 100vw, 672px"
              className={`${sheet.playerStill} ${sheet.poster}`}
            />
          ) : (
            <Still source={{ kind: "project", slug }} src={null} label={label} className={sheet.playerStill} period={3.6} />
          )}
          {hasVideo ? (
            <video
              ref={ref}
              className={sheet.playerVideo}
              src={video ?? undefined}
              loop
              playsInline
              preload="metadata"
              aria-hidden="true"
              onPlay={(e) => {
                claim(e.currentTarget);
                setPlaying(true);
              }}
              onPause={() => setPlaying(false)}
              onError={() => setFailed(true)}
            />
          ) : null}
          {hasVideo ? <span ref={barRef} className={sheet.progress} aria-hidden="true" /> : null}
        </div>
      </ViewTransition>
      {hasVideo ? null : <p className={sheet.noDemo}>No demo recorded yet. The picture above is a placeholder.</p>}
    </div>
  );
}
