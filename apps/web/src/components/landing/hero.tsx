"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowUpRightIcon, ChevronIcon } from "../icons";
import { Wordmark } from "../logo";
import { EVIDENCE, primary, REPO } from "./links";
import { LiveStats } from "./live-stats";

// WebGL only in the browser, after the page's words: the scene is a picture, not content.
const PowerScene = dynamic(() => import("../power-scene"), { ssr: false });
const delay = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

function Nav() {
  const link = "inline-flex items-center gap-1 transition-colors hover:text-foreground";
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-6 px-5 pt-[max(1.25rem,env(safe-area-inset-top))]">
      <Link href="/" aria-label="Wattify home">
        <Wordmark />
      </Link>
      <nav aria-label="Sections" className="hidden items-center gap-8 text-[15px] text-muted md:flex">
        <a href="#how" className={link}>
          How it works
        </a>
        <a href="#fiber" className={link}>
          Why Fiber
        </a>
        <a href={EVIDENCE} className={link}>
          Evidence <ArrowUpRightIcon className="size-3.5" />
        </a>
        <a href={REPO} className={link}>
          GitHub <ArrowUpRightIcon className="size-3.5" />
        </a>
      </nav>
      <div className="flex items-center gap-5">
        <Link href="/login" className="text-[15px] font-medium hover:underline">
          Sign in
        </Link>
        <Link href="/join" className={`${primary} max-sm:hidden`}>
          Create account
        </Link>
      </div>
    </header>
  );
}

/** The first screen: what Wattify is, a mini-grid that pays as it runs, and this deployment's real totals. */
export function Hero() {
  const [on, setOn] = useState(true);
  const [still, setStill] = useState(false);
  const [paused, setPaused] = useState(false);
  const scene = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setStill(reduce.matches);
    update();
    reduce.addEventListener("change", update);
    // Draw nothing while the scene is scrolled away.
    const observer = new IntersectionObserver(([entry]) => setPaused(!entry.isIntersecting));
    observer.observe(scene.current!);
    return () => {
      reduce.removeEventListener("change", update);
      observer.disconnect();
    };
  }, []);

  return (
    <section
      aria-labelledby="hero-title"
      className="ink relative isolate flex min-h-[max(720px,100svh)] flex-col overflow-hidden bg-background text-foreground"
    >
      <div aria-hidden className="sky absolute inset-0 -z-10" />
      <div aria-hidden className="grain absolute inset-0 -z-10 opacity-20 mix-blend-overlay" />
      <Nav />

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center px-5 pt-14 text-center sm:pt-20">
        <h1 id="hero-title" className="rise t-display max-w-4xl text-[46px] leading-[1.02] text-balance sm:text-7xl lg:text-[88px]">
          Solar power, paid <span className="t-accent text-brand">by the watt-hour.</span>
        </h1>
        <p className="rise mt-6 max-w-xl text-lg text-muted text-pretty sm:text-xl" style={delay(120)}>
          Your phone pays the mini-grid a few naira at a time, only while the power is on. Switch off and the paying
          stops.
        </p>
        <div className="rise mt-8 flex flex-col items-center gap-2 sm:flex-row" style={delay(240)}>
          <Link href="/join" className={primary}>
            Create account <ChevronIcon className="size-4 opacity-70" />
          </Link>
          <button
            type="button"
            onClick={() => setOn(!on)}
            className="inline-flex h-11 items-center gap-2.5 rounded-xl border border-border bg-surface/60 px-4 text-[15px] backdrop-blur-md transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span aria-hidden className={`size-2 rounded-full ${on ? "bg-brand" : "bg-muted"}`} />
            <span aria-hidden className="text-muted">
              {on ? "Power on" : "Power off"}
            </span>
            <span className="font-medium">{on ? "Switch off" : "Switch on"}</span>
          </button>
        </div>

        <div ref={scene} aria-hidden className="rise relative mt-4 min-h-[300px] w-full flex-1 sm:min-h-[380px]" style={delay(360)}>
          <div className="absolute inset-0">
            <PowerScene on={on} still={still} paused={paused} />
          </div>
        </div>
        <p aria-live="polite" className="sr-only">
          {on ? "The home is paying, so its power is on." : "The home stopped paying, so its power is off."}
        </p>

        <div className="rise w-full border-t border-border py-8" style={delay(480)}>
          <LiveStats />
        </div>
      </div>
    </section>
  );
}
