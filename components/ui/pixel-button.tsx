"use client";
import type { ComponentProps, ReactNode } from "react";
import "./pixel-button.css";

export type PixelButtonProps = Omit<ComponentProps<"button">, "children"> & {
  /** The words on the left */
  children: ReactNode;
  /** A quieter bit after a dot, such as a price or a name. It shortens first when room runs out. */
  detail?: ReactNode;
  /** On the right. A lightning bolt unless you give another. */
  icon?: ReactNode;
  /** The longest wording it will show, so the button keeps its width when the words change */
  room?: string;
  /** 28px tall instead of 36 */
  small?: boolean;
};

export function PixelButton({ children, detail, icon = <Bolt />, room, small = false, className = "", type = "button", onPointerEnter, onPointerMove, ...rest }: PixelButtonProps) {
  return <button type={type} data-small={small} className={`pxb ${className}`.trim()} {...rest} onPointerEnter={(e) => {
    // Where the mouse came in: the flicker spreads from there until it covers the button
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    // Far enough to cover the furthest corner, and always at the same speed
    const reach = Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y)) + 24;
    const set = e.currentTarget.style;
    set.setProperty("--x", `${x}px`);
    set.setProperty("--y", `${y}px`);
    set.setProperty("--mouse-x", `${x}px`);
    set.setProperty("--mouse-y", `${y}px`);
    set.setProperty("--reach", `${reach}px`);
    set.setProperty("--time", `${Math.round(reach / 0.13)}ms`);
    // Back to nothing first, so a quick return starts afresh instead of picking up the last fade
    e.currentTarget.dataset.restart = "";
    void getComputedStyle(e.currentTarget, "::after").opacity;
    delete e.currentTarget.dataset.restart;
    onPointerEnter?.(e);
  }} onPointerMove={(e) => {
    // Where the mouse is now: once the flicker has covered the button, it settles around this
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mouse-x", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--mouse-y", `${e.clientY - r.top}px`);
    onPointerMove?.(e);
  }}>
    <span className="pxb-rim" aria-hidden="true" />
    <span className="pxb-text"><span className="pxb-label" data-room={room}><span>{children}</span></span>{detail != null && <span className="pxb-detail">{detail}</span>}</span>
    <span className="pxb-icon" aria-hidden="true">{icon}</span>
  </button>;
}

export function Bolt() {
  return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" strokeLinecap="round"><path d="M9.9 1.9 2.9 7.3c-.4.3-.2.9.3 1l2.4.3c.3 0 .5.3.5.6l-.3 4.6c0 .5.5.7.9.4l6.6-5.300c.4-.3.2-.9-.3-1l-2.300-.3c-.3 0-.5-.3-.4-.6l.500-4.700c0-.5-.5-.7-.9-.4Z" /></svg>;
}
