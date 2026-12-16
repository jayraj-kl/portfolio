"use client";

import { motion } from "motion/react";
import { useId } from "react";
import type { Recognition } from "@/lib/content";
import { LiquidMetalBorder } from "@/components/ui/liquid-metal-border";
import { month } from "./dates";
import sheet from "./sheet.module.css";

const EXPO_OUT = [0.16, 1, 0.3, 1] as const;

// "Top 20 finalist" → "Top", "20", "finalist": the figure goes large at the centre. An honour
// with no figure keeps the ring and sets the whole rank small in the middle.
function splitRank(rank: string) {
  const m = /^(\D*?)\s*(\d+)\s*(.*)$/.exec(rank.trim());
  return m ? { above: m[1], figure: m[2], below: m[3] } : null;
}

/**
 * An honour a project earned: a paper seal in the liquid-metal rim, pinned on the poster's
 * top-left corner across the sheet's rule, like a badge on a uniform. Paper and ink are the
 * page's own, so it follows the theme. It presses on once, when its row comes into view.
 */
export function Seal({
  recognition: r,
  inline = false,
}: {
  recognition: Recognition;
  /** Set in the flow of a page, rather than pinned on a poster's corner. */
  inline?: boolean;
}) {
  const id = useId().replace(/:/g, "");
  const rank = splitRank(r.rank);
  const label = `${r.rank}, ${r.event} ${r.stage} at ${r.venue}, ${month(r.date)}. Run by ${r.by}.`;

  return (
    <motion.div
      className={inline ? sheet.sealInline : sheet.seal}
      role="img"
      aria-label={label}
      // Reduced motion shows it at rest, from the stylesheet (see .seal), so server and client agree.
      initial={{ opacity: 0, scale: 1.35 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true, amount: 0.6 }}
      transition={{ duration: 0.56, delay: 0.35, ease: EXPO_OUT }}
    >
      <LiquidMetalBorder radius={9999} rim={4} className={sheet.sealMetal}>
        <span className={sheet.sealDisc}>
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <defs>
              {/* The site's diagonal line screen, as a thin band round the edge. */}
              <pattern
                id={`${id}-screen`}
                width="2.4"
                height="2.4"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(-45)"
              >
                <rect width="0.75" height="2.4" fill="currentColor" opacity="0.3" />
              </pattern>
              <path id={`${id}-ring`} d="M50,50 m-38.5,0 a38.5,38.5 0 1,1 77,0 a38.5,38.5 0 1,1 -77,0" />
            </defs>
            <circle cx="50" cy="50" r="50" fill={`url(#${id}-screen)`} />
            <circle cx="50" cy="50" r="45" className={sheet.sealFace} />
            <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" strokeOpacity="0.5" strokeWidth="0.5" />
            <text className={sheet.sealMono} fontSize="6.4" fill="currentColor">
              <textPath href={`#${id}-ring`} textLength="240" lengthAdjust="spacing">
                {`${r.event} · ${r.stage} ·`}
              </textPath>
            </text>
            <circle cx="50" cy="50" r="31" fill="none" stroke="currentColor" strokeOpacity="0.6" strokeWidth="0.6" />
            {rank ? (
              <>
                <text className={sheet.sealMono} x="50" y="39" fontSize="6.4" letterSpacing="1.6" textAnchor="middle" fill="currentColor">
                  {rank.above}
                </text>
                <text className={sheet.sealFigure} x="50" y="63" fontSize="27" textAnchor="middle" fill="currentColor">
                  {rank.figure}
                </text>
                <text className={sheet.sealMono} x="50" y="72" fontSize="5.4" letterSpacing="1.2" textAnchor="middle" fill="currentColor">
                  {rank.below}
                </text>
              </>
            ) : (
              <text className={sheet.sealMono} x="50" y="52" fontSize="5.4" letterSpacing="1" textAnchor="middle" fill="currentColor">
                {r.rank}
              </text>
            )}
          </svg>
        </span>
      </LiquidMetalBorder>
    </motion.div>
  );
}
