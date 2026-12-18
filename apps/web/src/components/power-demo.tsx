"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { button } from "./button";

// WebGL only in the browser, and after the page's text: the scene is a picture, not content.
const PowerScene = dynamic(() => import("./power-scene"), { ssr: false });

/** The landing page's mini-grid: power flows while the home pays, and the visitor can switch it off. */
export function PowerDemo() {
  const [on, setOn] = useState(true);
  const [still, setStill] = useState(false);
  const [paused, setPaused] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setStill(reduce.matches);
    update();
    reduce.addEventListener("change", update);
    // Draw nothing while the scene is scrolled away.
    const observer = new IntersectionObserver(([entry]) => setPaused(!entry.isIntersecting));
    observer.observe(box.current!);
    return () => {
      reduce.removeEventListener("change", update);
      observer.disconnect();
    };
  }, []);

  return (
    <figure className="flex flex-col gap-4">
      <div ref={box} className="relative aspect-square w-full" aria-hidden>
        <div className="absolute inset-[22%] rounded-full bg-brand/20 blur-3xl" />
        <PowerScene on={on} still={still} paused={paused} />
      </div>
      <figcaption className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2" aria-live="polite">
            <span className={`size-2.5 rounded-full ${on ? "bg-brand" : "bg-muted"}`} />
            {on ? "Power on: this home pays every 5 seconds" : "Power off: nothing is being paid"}
          </p>
          <button type="button" onClick={() => setOn(!on)} className={button("secondary")}>
            {on ? "Switch off" : "Switch on"}
          </button>
        </div>
        <ul className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted">
          <li className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-brand" />
            Power to the home
          </li>
          <li className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-foreground" />
            Payments to the mini-grid
          </li>
        </ul>
      </figcaption>
    </figure>
  );
}
