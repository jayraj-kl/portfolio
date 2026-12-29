"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { CHECKPOINTS, MONTHS, WEEKS, type Bar, type Chart } from "@/components/goals/plan";
import { daysLeft, dsaDone } from "@/components/goals/sections";
import { useDoneDays, useDoneTasks } from "@/components/goals/ticks";
import styles from "@/components/home/home.module.css";
import { useToday } from "@/hooks/use-today";
import { addDays, daysBetween } from "@/lib/gre/dates";

const format = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", ...options });
const shortDay = (day: string) => format(day, { day: "numeric", month: "short" });
const monthName = (month: string) => format(`${month}-01`, { month: "long" });
// Months are YYYY-MM.
const nextMonth = (month: string) => addDays(`${month}-01`, 31).slice(0, 7);
const lastMonth = (month: string) => addDays(`${month}-01`, -1).slice(0, 7);

// The month nearest to the one asked for that the bar runs through.
function monthWithin({ start, end = start }: Bar, month: string): string {
  if (month < start.slice(0, 7)) return start.slice(0, 7);
  return month > end.slice(0, 7) ? end.slice(0, 7) : month;
}

function milestone(goal: Bar["goal"], month: string): string | undefined {
  if (goal !== "paper" && goal !== "study" && goal !== "second" && goal !== "dsa") return undefined;
  const found = month >= "2027-01" && MONTHS.find((m) => m.month === monthName(month))?.[goal];
  if (!found) return undefined;
  return goal === "dsa" ? `Problems solved by the end: ${found}` : found;
}

function Insight({ bar, month, today }: { bar: Bar; month: string; today: string | null }) {
  const doneDays = new Set(useDoneDays());
  const doneTasks = new Set(useDoneTasks());
  const { goal, start, end } = bar;

  if (!end) {
    const check = CHECKPOINTS.find((c) => c.date === start);
    return (
      <>
        <p className={`${styles.miniLabel} goals-insight-month`}>{shortDay(start)}</p>
        <p>{check?.question}</p>
        <p className="goals-insight-facts">
          If not: {check?.ifNot}
          {today && <span className={styles.data}> · {daysLeft(today, start)}</span>}
        </p>
      </>
    );
  }

  const weeks = WEEKS.filter((week) => week.start <= end && addDays(week.start, 6) >= start);
  const tasks = weeks.flatMap((week) =>
    week.tasks
      .filter((task) => task.goal === goal)
      .map((task) => ({ ...task, day: task.on ?? (week.start < start ? start : week.start) }))
      .filter((task) => task.day >= start && task.day <= end),
  );
  const [done, total] =
    goal === "dsa"
      ? [weeks.reduce((sum, week) => sum + dsaDone(week, doneDays), 0), weeks.reduce((sum, week) => sum + week.dsa, 0)]
      : [tasks.filter((task) => doneTasks.has(task.id)).length, tasks.length];
  const thisMonth = tasks.filter((task) => task.day.startsWith(month));
  const aim = milestone(goal, month);
  const when = !today ? "" : today < start ? `starts in ${daysLeft(today, start).replace(" left", "")}` : today > end ? `ended ${daysLeft(today, end)}` : daysLeft(today, end);

  return (
    <>
      <p className={`${styles.miniLabel} goals-insight-month`}>{monthName(month)}</p>
      {aim ? (
        <p>{aim}</p>
      ) : thisMonth.length > 0 ? (
        <ul>
          {thisMonth.slice(0, 3).map((task) => (
            <li key={task.id} data-done={doneTasks.has(task.id) || undefined}>
              {task.text}
            </li>
          ))}
          {thisMonth.length > 3 && <li className={styles.grey}>and {thisMonth.length - 3} more</li>}
        </ul>
      ) : (
        <p className={styles.grey}>Nothing planned this month.</p>
      )}
      <p className={`${styles.data} goals-insight-facts`}>
        {[
          `${Math.round((daysBetween(start, end) + 1) / 7)} weeks`,
          bar.open && "not decided yet",
          when,
          total > 0 && `${done} of ${total} ${goal === "dsa" ? "problems" : "tasks"} done`,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
    </>
  );
}

// The today line waits for 1 January: before that it would sit against the charts' left edge.
export function TimelineHint() {
  const today = useToday();
  return (
    <p className={styles.small}>
      Point at a bar, or tap it, to see that month.{today?.startsWith("2027") && " The solid line is today."}
    </p>
  );
}

export function Timeline({ title, from, to, months, bars }: Chart) {
  const today = useToday();
  const id = useId();
  const figure = useRef<HTMLElement>(null);
  const [reading, setReading] = useState<{ name: string; month: string } | null>(null);

  const total = daysBetween(from, to);
  // How far along the chart a day begins, from 0 to 1.
  const part = (day: string) => Math.min(Math.max(daysBetween(from, day) / total, 0), 1);
  const at = (day: string) => `${(part(day) * 100).toFixed(2)}%`;

  // A tap elsewhere or Escape closes it. Touch has no leaving to listen for.
  const open = reading !== null;
  useEffect(() => {
    if (!open) return;
    const onDown = (e: globalThis.PointerEvent) => {
      if (!figure.current?.contains(e.target as Node)) setReading(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setReading(null);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const read = (bar: Bar, month: string) => {
    const next = { name: bar.name, month: monthWithin(bar, month) };
    setReading((now) => (now?.name === next.name && now.month === next.month ? now : next));
  };

  // The month under the pointer.
  function monthAt(button: HTMLElement, x: number): string {
    const track = button.querySelector(".goals-track")!.getBoundingClientRect();
    const along = Math.min(Math.max((x - track.left) / track.width, 0), 1);
    return addDays(from, Math.min(Math.floor(along * total), total - 1)).slice(0, 7);
  }

  const onMouse = (bar: Bar) => (e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === "mouse") read(bar, monthAt(e.currentTarget, e.clientX));
  };

  const month = reading?.month;
  const band = month
    ? { "--month-start": at(`${month}-01`), "--month-width": `calc(${at(`${nextMonth(month)}-01`)} - ${at(`${month}-01`)})` }
    : {};

  return (
    <figure ref={figure} className="goals-timeline">
      <figcaption>{title}</figcaption>
      <div className="goals-months" aria-hidden="true">
        {months.map((day) => (
          <span key={day} className={styles.data} style={{ left: at(day) }}>
            {format(day, { month: "short" }).slice(0, 3)}
          </span>
        ))}
      </div>
      <ul
        data-active={open || undefined}
        style={band as CSSProperties}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") setReading(null);
        }}
      >
        {bars.map((bar, index) => {
          const { name, start, end } = bar;
          const active = reading?.name === name;
          return (
            <li key={name} data-main={bar.main} data-open={bar.open} data-active={active || undefined}>
              <button
                type="button"
                className="goals-bar"
                aria-expanded={active}
                aria-describedby={active ? `${id}-insight` : undefined}
                style={{ "--start": at(start), "--end": at(end ? addDays(end, 1) : start) } as CSSProperties}
                onPointerEnter={onMouse(bar)}
                onPointerMove={onMouse(bar)}
                onFocus={(e) => {
                  if (e.currentTarget.matches(":focus-visible")) read(bar, (today ?? start).slice(0, 7));
                }}
                onBlur={() => setReading((now) => (now?.name === name ? null : now))}
                onKeyDown={(e) => {
                  if (!active || !month || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
                  e.preventDefault();
                  read(bar, e.key === "ArrowRight" ? nextMonth(month) : lastMonth(month));
                }}
                onClick={(e) => {
                  // The mouse already opened it. A key press has no position, and toggles.
                  const { pointerType } = e.nativeEvent as globalThis.PointerEvent;
                  if (pointerType === "mouse") return;
                  const tapped = e.detail === 0 ? null : monthWithin(bar, monthAt(e.currentTarget, e.clientX));
                  if (active && (!tapped || tapped === month)) setReading(null);
                  else read(bar, tapped ?? (today ?? start).slice(0, 7));
                }}
              >
                <span className="goals-timeline-name">{name}</span>
                <span className="goals-track" aria-hidden="true">
                  {months.map((day) => (
                    <i key={day} style={{ left: at(day) }} />
                  ))}
                  <b data-day={end ? undefined : ""} />
                  {today && today >= months[0] && today < to && <i data-today="" style={{ left: at(today) }} />}
                </span>
                <span className={`${styles.data} goals-timeline-when`}>
                  {end ? (
                    <>
                      <span className="sr-only">{shortDay(start)} </span>to {shortDay(end)}
                    </>
                  ) : (
                    shortDay(start)
                  )}
                </span>
              </button>
              {active && month && (
                <div
                  id={`${id}-insight`}
                  role="tooltip"
                  className="goals-insight"
                  // The lower half opens upwards, so it stays over the chart.
                  data-above={index >= bars.length / 2 || undefined}
                  style={{ "--at": part(end ? `${month}-01` : start) } as CSSProperties}
                >
                  <Insight bar={bar} month={month} today={today} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </figure>
  );
}
