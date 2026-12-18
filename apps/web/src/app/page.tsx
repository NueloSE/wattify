import Link from "next/link";
import { button, card } from "@/components/button";
import { Wordmark } from "@/components/logo";
import { PowerDemo } from "@/components/power-demo";

export const metadata = { title: "Wattify · Solar power, paid by the watt-hour" };

const REPO = "https://github.com/NueloSE/wattify";

const FACTS = [
  ["₦0.02", "what a fan pays, every 5 seconds"],
  ["< 1 s", "for a payment to reach the mini-grid"],
  ["₦0", "owed when you switch off"],
];

const STEPS = [
  ["Top up with cash", "Hand cash to a Wattify agent near you. The same value reaches your phone in about a second."],
  ["Switch on", "Pick what you are powering. Every 5 seconds your phone pays for the next few seconds of power."],
  ["Switch off, stop paying", "Turn it off or close the app and the paying stops. Unused credit stays on your meter."],
];

const ROLES = [
  {
    name: "Households",
    text: "Power from ₦50 at a time, a live view of watts and cost, and a receipt for every session.",
    href: "/join",
    action: "Create account",
  },
  {
    name: "Agents",
    text: "Turn a neighbour's cash into credit in a second, and earn 1% of every payment your hub carries.",
    href: "/agent",
    action: "Open the agent console",
    note: "Needs an invite code",
  },
  {
    name: "Mini-grid operators",
    text: "Get paid while the energy is used, with a payment hash for every block. Set your tariff, cash out on-chain.",
    href: "/operator",
    action: "Open the operator dashboard",
    note: "Needs an invite code",
  },
];

const PATH = [
  ["Household's phone", "pays ₦0.0202"],
  ["Agent's hub", "keeps 1%"],
  ["Mini-grid", "receives ₦0.02"],
];

const WHY = [
  [
    "Too small for a blockchain",
    "A fan's payment is 0.002 CKB. Every output on CKB must hold at least 61 CKB, so payments this small only work in a payment channel.",
  ],
  ["Fast enough for a light switch", "Each payment goes from the phone, through the agent's hub, to the mini-grid in under a second."],
  [
    "Keys stay on the phone",
    "The passkey makes the wallet inside the browser. Our servers never see its keys, and the phone checks every bill before it pays.",
  ],
  ["Agents earn as power flows", "The agent's hub routes every payment and keeps a 1% fee, set once on its Fiber node."],
];

const LIVE = [
  "Passkey wallets, running in the browser",
  "Fiber channels and payments on CKB testnet",
  "Agent top-ups, sent over Fiber",
  "Operator revenue and on-chain cash-out",
];

const SIMULATED = [
  "The meter: the appliances you pick set the load",
  "The cash handed to the agent",
  "Naira, at a demo rate of ₦10 per CKB",
];

export default function Landing() {
  return (
    <div data-full className="flex flex-col">
      <section className="ink bg-background text-foreground">
        <div className="mx-auto max-w-6xl px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-16 lg:pb-24">
          <nav className="flex items-center justify-between gap-4">
            <Wordmark />
            <div className="flex items-center gap-6">
              <Link href="/how-it-works" className="hidden font-medium hover:underline sm:inline">
                How it works
              </Link>
              <a href={REPO} className="hidden font-medium hover:underline sm:inline">
                GitHub
              </a>
              <Link href="/login" className={button("secondary")}>
                Sign in
              </Link>
            </div>
          </nav>

          <div className="mt-10 grid items-center gap-12 lg:mt-14 lg:grid-cols-2">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-sm">
                <span className="size-2 rounded-full bg-brand" />
                Live on CKB testnet, paid over Fiber Network
              </p>
              <h1 className="mt-6 text-5xl font-bold tracking-tight text-balance sm:text-6xl">
                Solar power, paid by the watt-hour.
              </h1>
              <p className="mt-5 max-w-xl text-lg text-muted text-pretty">
                Wattify lets a home on a solar mini-grid pay for power a few naira at a time, from a phone, only while
                the power is on.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/join" className={button("primary", "lg")}>
                  Create account
                </Link>
                <Link href="/how-it-works" className={button("secondary", "lg")}>
                  How it works
                </Link>
              </div>
              <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-border pt-6">
                {FACTS.map(([value, label]) => (
                  <div key={label} className="flex flex-col-reverse justify-end gap-1">
                    <dt className="text-sm text-muted">{label}</dt>
                    <dd className="text-2xl font-bold tabular-nums sm:text-3xl">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <PowerDemo />
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-5 py-20">
        <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Three steps. No bulk buying.</h2>
        <p className="mt-3 max-w-2xl text-lg text-muted text-pretty">
          Prepaid power makes you pay before you use anything. Wattify bills the energy as it flows.
        </p>
        <ol className="mt-10 grid gap-4 md:grid-cols-3">
          {STEPS.map(([title, text], i) => (
            <li key={title} className={card}>
              <span className="flex size-9 items-center justify-center rounded-full bg-brand font-bold text-on-brand">
                {i + 1}
              </span>
              <h3 className="mt-4 text-xl font-semibold">{title}</h3>
              <p className="mt-2 text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-y border-border bg-surface">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">One network, three people.</h2>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {ROLES.map((role) => (
              <article key={role.name} className="flex flex-col rounded-2xl border border-border bg-background p-6">
                <h3 className="text-xl font-semibold">{role.name}</h3>
                <p className="mt-2 flex-1 text-muted">{role.text}</p>
                <Link href={role.href} className="mt-6 font-semibold underline underline-offset-4">
                  {role.action}
                </Link>
                {role.note && <p className="mt-1 text-sm text-muted">{role.note}</p>}
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="ink bg-background text-foreground">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Why it runs on Fiber Network.</h2>
          <p className="mt-3 max-w-2xl text-lg text-muted text-pretty">
            Every payment travels a payment channel from the household to the mini-grid. The agent&apos;s hub carries
            it and keeps its fee.
          </p>
          <ol className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-stretch">
            {PATH.map(([name, note], i) => (
              <li key={name} className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
                {i > 0 && (
                  <span aria-hidden className="text-center text-2xl text-brand">
                    <span className="sm:hidden">↓</span>
                    <span className="hidden sm:inline">→</span>
                  </span>
                )}
                <div className="flex-1 rounded-xl border border-border bg-surface px-4 py-3">
                  <p className="font-semibold">{name}</p>
                  <p className="text-sm text-muted">{note}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {WHY.map(([title, text]) => (
              <div key={title} className="rounded-2xl border border-border bg-surface p-6">
                <h3 className="text-xl font-semibold">{title}</h3>
                <p className="mt-2 text-muted">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-5 py-20">
        <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">What is real in this demo.</h2>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <div className={card}>
            <h3 className="flex items-center gap-2 text-xl font-semibold">
              <span className="size-2.5 rounded-full bg-brand" />
              Live on CKB testnet
            </h3>
            <ul className="mt-4 flex list-disc flex-col gap-2 pl-5">
              {LIVE.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div className={card}>
            <h3 className="flex items-center gap-2 text-xl font-semibold">
              <span className="size-2.5 rounded-full bg-muted" />
              Simulated
            </h3>
            <ul className="mt-4 flex list-disc flex-col gap-2 pl-5">
              {SIMULATED.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
        <a href={`${REPO}/blob/main/docs/EVIDENCE.md`} className="mt-6 inline-block font-medium underline underline-offset-4">
          See the testnet evidence: payment hashes and transactions
        </a>
      </section>

      <section className="mx-auto w-full max-w-6xl px-5 pb-20">
        <div className="ink rounded-3xl bg-background p-8 text-foreground sm:p-12">
          <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">Switch on your first watt-hour.</h2>
          <p className="mt-3 max-w-xl text-lg text-muted text-pretty">
            Create a household account on your phone, then top it up from the agent console.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/join" className={button("primary", "lg")}>
              Create account
            </Link>
            <Link href="/login" className={button("secondary", "lg")}>
              Sign in
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>Testnet demo. Meters and cash are simulated.</p>
          <nav className="flex gap-6">
            <Link href="/how-it-works" className="hover:underline">
              How it works
            </Link>
            <a href={REPO} className="hover:underline">
              GitHub
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
