"use client";

import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { CHECKPOINTS, DATES, TIERS, WEEKS, type Goal, type Week } from "@/components/goals/plan";
import { toggleDay, toggleTask, useDoneDays, useDoneTasks } from "@/components/goals/ticks";
import styles from "@/components/home/home.module.css";
import { PixelButton } from "@/components/ui/pixel-button";
import { useToday } from "@/hooks/use-today";
import { addDays, daysBetween } from "@/lib/gre/dates";

// The calendar's months. Weeks that straddle two of them show in both.
const FIRST_MONTH = "2027-01-01";
const LAST_MONTH = "2027-12-01";
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DEADLINES = new Map(DATES.map((d) => [d.date, d]));

const SUNDAY = 0;
const SATURDAY = 6;

const utc = (key: string) => new Date(`${key}T00:00:00Z`);
const format = (key: string, options: Intl.DateTimeFormatOptions) =>
  utc(key).toLocaleDateString("en-GB", { ...options, timeZone: "UTC" });

// The week a day falls in; past either end of the plan, the nearest one.
function weekIndex(day: string): number {
  const weeks = Math.floor(daysBetween(WEEKS[0].start, day) / 7);
  return Math.min(Math.max(weeks, 0), WEEKS.length - 1);
}

// One DSA problem is each weekday's task, so a weekday that is done is a problem done.
export function dsaDone(week: Week, doneDays: ReadonlySet<string>): number {
  if (!week.dsa) return 0;
  return [0, 1, 2, 3, 4].filter((i) => doneDays.has(addDays(week.start, i))).length;
}

function describeDay(today: string): { line: string; rest: boolean } {
  const week = WEEKS[weekIndex(today)];
  const weekday = utc(today).getUTCDay();
  if (week.off?.includes(today)) return { line: "Day off.", rest: true };
  if (weekday === SUNDAY) return { line: "Rest.", rest: true };
  // January's Saturdays belong to study, so a dated task speaks for the day before the paper does.
  const planned = week.tasks.filter((task) => task.on === today).map((task) => `${task.text}.`);
  if (weekday === SATURDAY) {
    const paper = planned.length === 0 || week.tasks.some((t) => t.on === today && t.goal === "second" && today >= "2027-02-01");
    return { line: paper ? "Three hours on the paper." : planned[0], rest: false };
  }
  if (week.dsa) return { line: "One DSA problem. Thirty minutes is enough.", rest: false };
  return { line: planned[0] ?? "No DSA this week.", rest: false };
}

// Until the browser's day is known, blanks hold the space so nothing jumps.
export function Today() {
  const today = useToday();
  const done = useDoneDays().includes(today ?? "");
  const day = today ? describeDay(today) : null;
  return (
    <header>
      <h1 className="goals-date">
        <span>{today ? format(today, { weekday: "long" }) : "\u00a0"} </span>
        <span>{today ? format(today, { day: "numeric", month: "long" }) : "\u00a0"}</span>
      </h1>
      <p className="goals-line">{day?.line ?? "\u00a0"}</p>
      {!day?.rest && (
        <div className="goals-action">
          {today && (
            <PixelButton
              aria-pressed={done}
              onClick={() => toggleDay(today)}
              className="goals-button"
              icon={done ? <Check strokeWidth={1.75} /> : undefined}
              detail={done ? <span aria-hidden="true">Undo</span> : undefined}
            >
              Done for today
            </PixelButton>
          )}
        </div>
      )}
    </header>
  );
}

// The first of the month `by` months away from a day's own, kept inside the calendar.
function monthStart(day: string, by = 0): string {
  const date = utc(day);
  const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + by, 1)).toISOString().slice(0, 10);
  return start < FIRST_MONTH ? FIRST_MONTH : start > LAST_MONTH ? LAST_MONTH : start;
}

const weekDays = (week: Week) => WEEKDAYS.map((_, i) => addDays(week.start, i));
const shortDay = (day: string) => format(day, { day: "numeric", month: "short" });
const weekName = (week: Week) => `${shortDay(week.start)} to ${shortDay(addDays(week.start, 6))}`;

function WeekList({ week }: { week: Week }) {
  const doneDays = new Set(useDoneDays());
  const doneTasks = useDoneTasks();
  const end = addDays(week.start, 6);
  const inWeek = (item: { date: string }) => item.date >= week.start && item.date <= end;
  return (
    <div className="goals-panel" aria-live="polite">
      <h3 className={styles.h3}>{weekName(week)}</h3>
      {week.draft && <p className={styles.small}>A draft until I choose jobs or research in March.</p>}
      {DATES.filter(inWeek).map((d) => (
        <p key={d.date}>
          <strong>{d.name}</strong>{" "}
          <span className={styles.small}>
            {d.status === "my date" ? "my deadline" : "deadline"}, {shortDay(d.date)}
            {(d.status === "estimate" || d.status === "guess") && ` (${d.status})`}
          </span>
        </p>
      ))}
      {week.tasks.length > 0 && (
        <ul>
          {week.tasks.map((task) => (
            <li key={task.id}>
              <label className="goals-task">
                <input type="checkbox" checked={doneTasks.includes(task.id)} onChange={() => toggleTask(task.id)} />
                <span data-due={task.due}>{task.text}</span>
                {task.on && <span className={styles.miniLabel}>{format(task.on, { weekday: "short" })}</span>}
              </label>
            </li>
          ))}
        </ul>
      )}
      {week.dsa > 0 && (
        <p className={styles.small}>
          DSA{week.topic && `, ${week.topic}`}: {dsaDone(week, doneDays)} of {week.dsa} done
        </p>
      )}
      {CHECKPOINTS.filter(inWeek).map((c) => (
        <p key={c.date} className={styles.small}>
          Check on {shortDay(c.date)}: {c.question} If not: {c.ifNot}.
        </p>
      ))}
      {week.tasks.length === 0 && week.dsa === 0 && <p className={styles.grey}>Light week. Nothing to do.</p>}
    </div>
  );
}

export function Calendar() {
  const today = useToday();
  const done = new Set(useDoneDays());
  // Null follows the current week, even when it changes while the page is open.
  const [picked, setPicked] = useState<{ month: string; week: number } | null>(null);
  if (!today) return <div className="goals-blank" />;

  const current = weekIndex(today);
  const { month, week: shown } = picked ?? { month: monthStart(today), week: current };
  const monthWeeks = WEEKS.map((week, index) => ({ index, days: weekDays(week) })).filter(({ days }) =>
    days.some((day) => day.slice(0, 7) === month.slice(0, 7)),
  );

  // Another month opens on this week when it is today's month, and on its first week otherwise.
  const goMonth = (by: number) => {
    const target = monthStart(month, by);
    setPicked(target === monthStart(today) ? null : { month: target, week: weekIndex(target) });
  };

  return (
    <div className="goals-calendar">
      <div>
        <div className="goals-month-head">
          <h2 className={styles.h3}>{format(month, { month: "long", year: "numeric" })}</h2>
          <div>
            <button type="button" aria-label="Previous month" disabled={month === FIRST_MONTH} onClick={() => goMonth(-1)}>
              <ChevronLeft size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button type="button" aria-label="Next month" disabled={month === LAST_MONTH} onClick={() => goMonth(1)}>
              <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="goals-row" aria-hidden="true">
          {WEEKDAYS.map((name) => (
            <span key={name} className={styles.miniLabel}>
              {name[0]}
            </span>
          ))}
        </div>
        {monthWeeks.map(({ index, days }) => {
          const finished = days.filter((day) => done.has(day)).length;
          const deadlines = days.flatMap((day) => DEADLINES.get(day)?.name ?? []);
          return (
            <button
              key={index}
              type="button"
              className="goals-row goals-week"
              aria-pressed={index === shown}
              aria-current={index === current ? "date" : undefined}
              aria-label={[
                weekName(WEEKS[index]),
                finished > 0 && `${finished} ${finished === 1 ? "day" : "days"} done`,
                deadlines.length > 0 && `deadline: ${deadlines.join(", ")}`,
              ]
                .filter(Boolean)
                .join(", ")}
              onClick={() => setPicked({ month, week: index })}
            >
              {days.map((day) => (
                <span
                  key={day}
                  className="goals-day"
                  data-done={done.has(day) || undefined}
                  data-today={day === today || undefined}
                  data-deadline={DEADLINES.has(day) || undefined}
                  data-outside={day.slice(0, 7) !== month.slice(0, 7) || undefined}
                >
                  {Number(day.slice(8))}
                </span>
              ))}
            </button>
          );
        })}
        <p className={`${styles.small} goals-key`}>Pick a week. Filled is done, a dot is a deadline.</p>
      </div>
      <WeekList week={WEEKS[shown]} />
    </div>
  );
}

export function daysLeft(today: string, date: string): string {
  const days = daysBetween(today, date);
  if (days === 0) return "today";
  const count = Math.abs(days);
  return `${count} ${count === 1 ? "day" : "days"} ${days > 0 ? "left" : "ago"}`;
}

export function Goals() {
  const today = useToday();
  const doneDays = new Set(useDoneDays());
  const doneTasks = new Set(useDoneTasks());

  // A goal with a date counts down to it; one without shows how much of it is done.
  function measure(goal: Goal): string {
    if (goal.date) return today ? daysLeft(today, goal.date.key) : "\u00a0";
    if (goal.id === "dsa") {
      const done = WEEKS.reduce((sum, week) => sum + dsaDone(week, doneDays), 0);
      return `${done} of ${WEEKS.reduce((sum, week) => sum + week.dsa, 0)}`;
    }
    const tasks = WEEKS.flatMap((week) => week.tasks).filter((task) => task.goal === goal.id);
    return `${tasks.filter((task) => doneTasks.has(task.id)).length} of ${tasks.length}`;
  }

  return TIERS.map((tier) => (
    <section key={tier.name} className="goals-tier" aria-labelledby={`tier-${tier.name}`}>
      <h3 id={`tier-${tier.name}`} className={styles.h3}>
        {tier.name}
      </h3>
      <ul>
        {tier.goals.map((goal) => (
          <li key={goal.id}>
            <div>
              <h4>{goal.name}</h4>
              <p className={styles.small}>
                {goal.finish}
                {goal.date && (
                  <>
                    {" "}
                    <time dateTime={goal.date.key} className={styles.data}>
                      {goal.date.label}
                    </time>
                  </>
                )}
              </p>
            </div>
            <span className={styles.data}>{measure(goal)}</span>
          </li>
        ))}
      </ul>
    </section>
  ));
}
