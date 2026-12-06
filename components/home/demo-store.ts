// The demos on a page share one rule: only one plays at a time. Whichever starts last wins, and
// the one it replaces pauses. A reader who pauses a demo themselves has said they don't want
// motion, so nothing starts on its own again until they press play.

let current: HTMLVideoElement | null = null;
let held = false;

/** Call from a video's play event: pauses whichever demo was playing before it. */
export function claim(video: HTMLVideoElement) {
  if (current && current !== video && !current.paused) current.pause();
  current = video;
}

export function release(video: HTMLVideoElement) {
  if (current === video) current = null;
}

/** The reader paused a demo (true) or pressed play on one (false). */
export function holdAutoplay(on: boolean) {
  held = on;
}

type NetworkInformation = { saveData?: boolean };

/**
 * Whether a demo may start without being asked: not under reduced motion, not with the data
 * saver on, and not once the reader has paused one. They can still always press play.
 */
export function mayAutoplay() {
  if (held) return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const conn = (navigator as Navigator & { connection?: NetworkInformation }).connection;
  return !conn?.saveData;
}

/**
 * Plays a video and reports whether it started. A browser that refuses (autoplay blocked, a
 * low-power mode) leaves it on its poster.
 */
export async function tryPlay(video: HTMLVideoElement) {
  try {
    await video.play();
    return true;
  } catch {
    return false;
  }
}
