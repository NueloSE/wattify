import Link from "next/link";
import { button } from "@/components/button";
import { Wordmark } from "@/components/logo";

const STEPS = ["Top up with cash at your agent", "Switch on: your phone pays as you go", "Switch off: the paying stops"];

export default function Landing() {
  return (
    <>
      <Wordmark />
      <section className="my-auto py-12">
        <h1 className="text-4xl font-bold tracking-tight text-balance">Solar power, paid by the watt-hour.</h1>
        <p className="mt-4 text-lg text-muted text-pretty">
          Your phone pays the mini-grid a few naira at a time, only while your power is on.
        </p>
        <ol className="mt-8 flex flex-col gap-3">
          {STEPS.map((step, i) => (
            <li key={step} className="flex items-center gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-on-brand">
                {i + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
        <div className="mt-8 flex flex-col gap-3">
          <Link href="/join" className={button("primary", "lg")}>
            Create account
          </Link>
          <Link href="/login" className={button("secondary", "lg")}>
            Sign in
          </Link>
        </div>
        <Link href="/how-it-works" className="mt-6 inline-block font-medium underline underline-offset-4">
          How it works
        </Link>
      </section>
      <p className="text-sm text-muted">Testnet demo. Meters and cash are simulated.</p>
    </>
  );
}
