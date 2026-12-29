import Link from "next/link";
import { CHARTS, MAPS, MONTHS, NORMAL_WEEK, PLANS, RULES } from "@/components/goals/plan";
import { Calendar, Goals, Today } from "@/components/goals/sections";
import { Timeline, TimelineHint } from "@/components/goals/timeline";
import { PAGE_STYLE, PAPER_SHADER_STYLE, Ext, Row } from "@/components/home/home-page";
import { PressFeedback } from "@/components/home/interactive";
import { Dock } from "@/components/home/parts";
import styles from "@/components/home/home.module.css";
import sheet from "@/components/home/sheet.module.css";

// The home page's own plate: its frame, hatched gutters, type and dock. It leaves out the notch
// and the command palette, which must never list this page, and the footer.
export function GoalsPage() {
  return (
    <div data-home-root className={`${styles.root} goals`}>
      <style>{PAGE_STYLE}</style>
      <style data-paper-shader="">{PAPER_SHADER_STYLE}</style>
      <main id="main" tabIndex={-1}>
        <Row rowClass={`${styles.bandRow} ${styles.topBand}`} cellClass={styles.band}>
          {null}
        </Row>
        <Row cellClass={sheet.plain}>
          <Today />
          <Calendar />
        </Row>

        <Row id="goals" label="Goals">
          <Goals />
        </Row>

        <Row id="timeline" label="The year">
          <TimelineHint />
          {CHARTS.map((chart) => (
            <Timeline key={chart.title} {...chart} />
          ))}
        </Row>

        <Row id="plan" label="The plan behind it">
          <details className="goals-details">
            <summary>A normal week, and what to drop first</summary>
            <ul className={styles.quiet}>
              {NORMAL_WEEK.map((slot) => (
                <li key={slot.when} className="goals-slot">
                  <span>{slot.when}</span>
                  <span className={styles.grey}>{slot.what}</span>
                  <span className={styles.data}>{slot.time}</span>
                </li>
              ))}
            </ul>
            <dl className="goals-rules">
              {RULES.map((rule) => (
                <div key={rule.title}>
                  <dt>{rule.title}</dt>
                  <dd className={styles.small}>{rule.body}</dd>
                </div>
              ))}
            </dl>
          </details>
          <details className="goals-details">
            <summary>January to June, month by month</summary>
            {MONTHS.map((m) => (
              <section key={m.month}>
                <h3>{m.month}</h3>
                <dl>
                  <dt>Research paper</dt>
                  <dd>{m.paper}</dd>
                  <dt>AI and RL</dt>
                  <dd>{m.study}</dd>
                  <dt>Second paper</dt>
                  <dd>{m.second}</dd>
                  <dt>DSA so far</dt>
                  <dd>{m.dsa}</dd>
                </dl>
              </section>
            ))}
          </details>
          <details className="goals-details">
            <summary>How this fits my learning maps</summary>
            <p className={styles.small}>
              “RL map 4” is section 4 of the Reinforcement learning map on my{" "}
              <Link href="/learn" className={styles.link}>
                learning page
              </Link>
              . Study stops in mid-September to make room for applications.
            </p>
            {MAPS.map((m) => (
              <section key={m.map}>
                <h3>{m.map}</h3>
                <dl>
                  <dt>In 2027</dt>
                  <dd>{m.now}</dd>
                  <dt>Left for later</dt>
                  <dd>{m.later}</dd>
                </dl>
              </section>
            ))}
          </details>
          <ul className="goals-links">
            {PLANS.map((plan) => (
              <li key={plan.href}>
                <Ext href={plan.href}>{plan.label}</Ext>
              </li>
            ))}
          </ul>
        </Row>

        <Row rowClass={styles.bandRow} cellClass={styles.band}>
          {null}
        </Row>
      </main>
      <Dock />
      <PressFeedback />
    </div>
  );
}
