"use client";

import { useEffect, useRef, type ReactNode } from "react";

export default function WalkthroughRow({ id, reverse, children }: { id: string; reverse?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const row = ref.current;
    if (!row || !("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        row.classList.add("is-revealed");
        observer.unobserve(row);
      }
    }, { threshold: 0.18, rootMargin: "0px 0px -8%" });
    row.classList.add("is-reveal-ready");
    observer.observe(row);
    return () => {
      observer.disconnect();
      row.classList.remove("is-reveal-ready", "is-revealed");
    };
  }, []);

  return <article id={id} ref={ref} className={`walk-row${reverse ? " reverse" : ""}`} data-reveal>{children}</article>;
}
