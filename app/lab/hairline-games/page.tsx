import type { Metadata } from "next";
import { HairlineGame } from "@/components/home/hairline-game";
import styles from "@/components/home/home.module.css";

export const metadata: Metadata = {
  title: "Hairline games lab",
  robots: { index: false, follow: false },
};

// Six small games drawn as hairline figures, side by side, to choose from before any of them
// goes on the home page. Not linked from the site. `?only=<name>` shows one.
const GAMES = [
  { name: "tilt-tray", title: "Tilt tray" },
  { name: "stacker", title: "Stacker" },
  { name: "rolling-block", title: "Rolling block" },
  { name: "crates", title: "Crates" },
  { name: "lights-out", title: "Lights out" },
  { name: "putting-green", title: "Putting green" },
];

export default async function Page({ searchParams }: { searchParams: Promise<{ only?: string }> }) {
  const { only } = await searchParams;
  // Any figure can be opened alone, listed or not, to check it while it is being made.
  const games = only ? (GAMES.filter((g) => g.name === only).length ? GAMES.filter((g) => g.name === only) : [{ name: only, title: only }]) : GAMES;
  return (
    <div data-home-root className={styles.root}>
      <main className={styles.gameLab}>
        <h1 className={styles.gameLabTitle}>Hairline games</h1>
        <div className={styles.gameGrid}>
          {games.map((g) => (
            <section key={g.name} className={styles.gameCell} aria-labelledby={`game-${g.name}`}>
              <h2 id={`game-${g.name}`} className={styles.gameTitle}>
                {g.title}
              </h2>
              <HairlineGame name={g.name} title={g.title} />
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
