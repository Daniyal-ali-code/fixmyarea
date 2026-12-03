"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { withGsap } from "@/lib/motion";

// Route entrance: page content springs in (rise + slight scale) on
// every navigation. Keyed by pathname so client-side route changes
// re-run it; the root layout wraps children in this.
export function PageEnter({ children }) {
  const pathname = usePathname();
  const ref = useRef(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    withGsap((gsap) => {
      gsap.fromTo(
        el,
        { opacity: 0, y: 16, scale: 0.995 },
        { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "power3.out", overwrite: true, clearProps: "transform" }
      );
    });
  }, [pathname]);

  return <div ref={ref}>{children}</div>;
}

// Staggered entrance for card grids: children spring up one after
// another. Props are cleared afterwards so hover states keep working.
export function Stagger({ children, className }) {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || el.children.length === 0) return;
    withGsap((gsap) => {
      gsap.fromTo(
        el.children,
        { opacity: 0, y: 24, scale: 0.97 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.55,
          stagger: 0.07,
          ease: "power3.out",
          overwrite: true,
          clearProps: "opacity,transform",
        }
      );
    });
  }, []);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

// Scroll reveal: fades + lifts content in when it enters the
// viewport. `delay` staggers siblings (ms).
export function Reveal({ children, className = "", delay = 0, as: Tag = "div" }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            el.classList.add("is-in");
            io.disconnect();
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Tag ref={ref} className={`reveal ${className}`} style={{ "--reveal-delay": `${delay}ms` }}>
      {children}
    </Tag>
  );
}

// Animated number counter: counts up when scrolled into view.
export function Counter({ value, suffix = "", className = "" }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting) return;
        io.disconnect();
        const target = Number(value) || 0;
        const start = performance.now();
        const duration = 1100;
        const tick = (now) => {
          const t = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - t, 3);
          setShown(Math.round(target * eased));
          if (t < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.3 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  }, [value]);

  return (
    <span ref={ref} className={className}>
      {shown.toLocaleString()}
      {suffix}
    </span>
  );
}
