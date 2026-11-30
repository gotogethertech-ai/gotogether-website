"use client";

import { useEffect, useRef, useState, type CSSProperties, type ElementType, type ReactNode } from "react";

/**
 * Scroll-reveal wrapper: fades/slides its children in the first time they
 * enter the viewport. Pure CSS transition (see .reveal in globals.css),
 * one shared IntersectionObserver per element, disconnects after firing.
 * Honours prefers-reduced-motion via the CSS. A <noscript> rule in the
 * root layout keeps content visible without JavaScript.
 */
export function Reveal({
  children,
  as: Tag = "div",
  delay = 0,
  scale = false,
  className = "",
  style,
  threshold = 0.15,
}: {
  children: ReactNode;
  as?: ElementType;
  delay?: number;
  scale?: boolean;
  className?: string;
  style?: CSSProperties;
  threshold?: number;
}) {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      Promise.resolve().then(() => setVisible(true));
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold, rootMargin: "0px 0px -40px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);

  return (
    <Tag
      ref={ref}
      className={`reveal ${scale ? "reveal-scale" : ""} ${visible ? "is-visible" : ""} ${className}`}
      style={{ ...style, ["--reveal-delay" as string]: `${delay}ms` }}
    >
      {children}
    </Tag>
  );
}
