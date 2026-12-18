import { Instrument_Serif } from "next/font/google";
import Link from "next/link";
import type { ReactNode, SVGProps } from "react";
import { ArrowUpRightIcon, CheckIcon, ChevronIcon, KeyIcon, PowerIcon, ShieldIcon, SlidersIcon } from "@/components/icons";
import { Hero } from "@/components/landing/hero";
import { primary, REPO } from "@/components/landing/links";
import { AgentMock, OperatorMock, PowerMock, ReceiptMock } from "@/components/landing/mocks";
import { Reveal } from "@/components/landing/reveal";
import { Wordmark } from "@/components/logo";

export const metadata = { title: "Wattify · Electricity, paid by the watt-hour" };

// Only the landing page sets a phrase of each headline in an italic serif.
const serif = Instrument_Serif({ weight: "400", style: "italic", subsets: ["latin"], variable: "--font-serif" });

const eyebrow = "font-mono text-xs uppercase tracking-[0.16em] text-muted";
const heading = "t-display text-4xl leading-[1.04] text-balance sm:text-6xl";
const secondary =
  "inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-border px-4 text-[15px] font-medium transition-colors hover:bg-surface " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export default function Landing() {
  return (
    <div data-full className={`${serif.variable} flex flex-col`}>
      <Hero />
      <HowItWorks />
      <Promises />
      <Fiber />
      <Suppliers />
      <Questions />
      <Closing />
    </div>
  );
}

/** Crosshairs on the four corners of a hairline frame. */
function Corners() {
  return ["left-0 top-0", "left-full top-0", "left-0 top-full", "left-full top-full"].map((at) => (
    <span key={at} aria-hidden className={`plus ${at} text-foreground/40`} />
  ));
}

const STEPS: { who: string; title: string; text: string; wash: string; span?: string; mock: ReactNode }[] = [
  {
    who: "Agent",
    title: "Top up with cash",
    text: "Hand naira to a Wattify agent near you. They send the same value to your phone over Fiber, and it arrives in about a second.",
    wash: "wash-amber",
    span: "lg:col-span-2",
    mock: <AgentMock />,
  },
  {
    who: "Household",
    title: "Switch on",
    text: "Every five seconds your phone pays for the next few seconds of power. Stop paying and the meter cuts off.",
    wash: "wash-clay",
    mock: <PowerMock />,
  },
  {
    who: "Household",
    title: "Keep the receipt",
    text: "Each session ends with what you used, what it cost, the agent's fee and every payment's hash.",
    wash: "wash-sage",
    mock: <ReceiptMock />,
  },
  {
    who: "Operator",
    title: "The supplier is paid as power flows",
    text: "Money reaches the supplier while the power flows, not at the end of the month. No bills to chase, and no debts to argue over.",
    wash: "wash-dusk",
    span: "lg:col-span-2",
    mock: <OperatorMock />,
  },
];

function HowItWorks() {
  return (
    <section id="how" aria-labelledby="how-title" className="scroll-mt-4 px-5 pt-24 pb-12 sm:pt-32">
      <Reveal className="mx-auto max-w-3xl text-center">
        <p className={eyebrow}>How it works</p>
        <h2 id="how-title" className={`${heading} mt-5`}>
          Pay for power <span className="t-accent">the way you use it.</span>
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-lg text-muted text-pretty">
          No estimated bills and no units to buy first. Your phone pays your power supplier a little at a time, for
          exactly the energy your meter measures.
        </p>
      </Reveal>

      <Reveal className="relative mx-auto mt-16 max-w-6xl border border-border">
        <Corners />
        <ol className="grid gap-px bg-border lg:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step.title} className={`bg-background ${step.span ?? ""}`}>
              <div className={`${step.wash} flex h-full flex-col gap-8 p-6 sm:p-8`}>
                <div className="max-w-md">
                  <p className={eyebrow}>
                    {String(i + 1).padStart(2, "0")} · {step.who}
                  </p>
                  <h3 className="mt-3 text-2xl font-medium tracking-tight">{step.title}</h3>
                  <p className="mt-2 text-muted text-pretty">{step.text}</p>
                </div>
                <div className="mt-auto">{step.mock}</div>
              </div>
            </li>
          ))}
        </ol>
      </Reveal>
    </section>
  );
}

const PROMISES: [(p: SVGProps<SVGSVGElement>) => ReactNode, string, string][] = [
  [
    KeyIcon,
    "Hold your keys",
    "Your wallet key is made from your passkey, in your browser, each time you sign in. Nobody stores it: not us, not the browser.",
  ],
  [
    ShieldIcon,
    "Send your payment elsewhere",
    "The supplier's key is built into the app. Even a hacked server can't point your payment at anyone else.",
  ],
  [
    SlidersIcon,
    "Take more than your limit",
    "Your phone refuses any invoice that doesn't match its quote, costs over 0.1 CKB, or would pass the limit you set.",
  ],
  [CheckIcon, "Fake a payment", "Credit is added only when the supplier's own Fiber node reports the payment as Paid."],
  [PowerIcon, "Charge you after you switch off", "The paying stops with the power. Anything you paid ahead stays on your meter."],
];

function Promises() {
  return (
    <section aria-labelledby="promises-title" className="px-5 py-24 sm:py-32">
      <div className="mx-auto max-w-6xl">
        <Reveal className="grid gap-6 lg:grid-cols-2 lg:items-end">
          <h2 id="promises-title" className={heading}>
            Your money stays <span className="t-accent">on your phone.</span>
          </h2>
          <p className="max-w-md text-lg text-muted text-pretty lg:justify-self-end">
            Wattify&rsquo;s server runs the meters and keeps the books. Here is what it can&rsquo;t do, whoever runs it.
          </p>
        </Reveal>
        <Reveal className="relative mt-14 border border-border">
          <Corners />
          <ul className="grid gap-px bg-border sm:grid-cols-2 lg:grid-cols-5">
            {PROMISES.map(([Icon, title, text]) => (
              <li key={title} className="flex flex-col bg-background p-6">
                <Icon className="size-5 text-foreground" />
                <p className="mt-10 font-mono text-xs uppercase tracking-[0.16em] text-muted">It can&rsquo;t</p>
                <h3 className="mt-1.5 text-lg font-medium leading-snug tracking-tight">{title}</h3>
                <p className="mt-2 text-[15px] text-muted text-pretty">{text}</p>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}

const ROUTE: [string, string, string][] = [
  ["Your phone", "pays ₦0.0202", "A Fiber node in the browser"],
  ["The agent's hub", "keeps 1%", "Finds the route, earns the fee"],
  ["Your power supplier", "receives ₦0.02", "Issues the invoice, sees it Paid"],
];

const PROOF: [string, string, string, string, string][] = [
  [
    "Fiber · fnn 0.10.1",
    "Three real Fiber nodes",
    "Each home's node runs in its browser as WebAssembly. The agent's hub and the supplier run fnn on our server.",
    `${REPO}#how-wattify-uses-fiber`,
    "How it uses Fiber",
  ],
  [
    "CKB testnet",
    "Channels on chain",
    "Each home gets a refundable 170 CKB deposit and a 200 CKB channel from the hub. Cashing out closes it on CKB.",
    `${REPO}#measured-on-testnet`,
    "Results and transactions",
  ],
  [
    "WebAuthn · PRF",
    "A wallet in a passkey",
    "A fingerprint or face scan opens the wallet. Its keys are worked out from the passkey on the phone, so there is no seed phrase to write down or lose.",
    `${REPO}#security`,
    "Security notes",
  ],
];

function Hop() {
  return (
    <span aria-hidden className="flex h-24 flex-col items-center justify-between py-3 md:h-auto md:flex-1 md:flex-row md:px-4 md:py-0">
      {Array.from({ length: 7 }, (_, i) => (
        <span key={i} className="size-1.5 rounded-full bg-brand motion-safe:animate-chase" style={{ animationDelay: `${i * 0.11}s` }} />
      ))}
    </span>
  );
}

function Fiber() {
  return (
    <section
      id="fiber"
      aria-labelledby="fiber-title"
      className="ink relative isolate scroll-mt-4 overflow-hidden bg-background px-5 py-24 text-foreground sm:py-32"
    >
      <div aria-hidden className="grain absolute inset-0 -z-10 opacity-15 mix-blend-overlay" />
      <div className="mx-auto max-w-6xl">
        <Reveal className="max-w-3xl">
          <p className={eyebrow}>Why Fiber Network</p>
          <h2 id="fiber-title" className={`${heading} mt-5`}>
            A payment of two kobo, <span className="t-accent text-brand">every five seconds.</span>
          </h2>
          <p className="mt-6 max-w-2xl text-lg text-muted text-pretty">
            That is what a fan costs on Wattify. A bank or card fee is bigger than the payment, and a blockchain transaction
            for each one would be slow and cost more than the power. Fiber payment channels carry it in under a second, for
            a 1% fee, and settle on CKB when you cash out.
          </p>
        </Reveal>

        <Reveal className="mt-14 flex flex-col md:flex-row">
          {ROUTE.map(([name, amount, role], i) => (
            <div key={name} className="contents">
              {i > 0 && <Hop />}
              <div className="rounded-2xl border border-border bg-surface/70 p-5 backdrop-blur-sm md:w-60">
                <p className="text-muted">{name}</p>
                <p className="mt-1 text-2xl font-medium tracking-tight tabular-nums">{amount}</p>
                <p className="mt-3 text-sm text-muted">{role}</p>
              </div>
            </div>
          ))}
        </Reveal>

        <Reveal className="mt-16 grid gap-px overflow-hidden rounded-2xl border border-border bg-border md:grid-cols-3">
          {PROOF.map(([tag, title, text, href, link]) => (
            <div key={tag} className="flex flex-col bg-background p-6">
              <p className={eyebrow}>{tag}</p>
              <h3 className="mt-6 text-xl font-medium tracking-tight">{title}</h3>
              <p className="mt-2 text-muted text-pretty">{text}</p>
              <a href={href} className="mt-6 inline-flex items-center gap-1 self-start font-medium text-brand hover:underline">
                {link} <ArrowUpRightIcon className="size-4" />
              </a>
            </div>
          ))}
        </Reveal>
      </div>
    </section>
  );
}

const SUPPLIERS: [string, string, string][] = [
  ["Live in this demo", "Solar mini-grids", "Towns and villages the national grid doesn't reach. The operator owns the meters, so it can start today."],
  ["Next", "Estates and compounds", "Power from a shared generator or solar system, paid for flat by flat for what each one used."],
  ["Later", "Power companies (DisCos)", "Homes pay as they use instead of buying units first: no token to type in and no bill to estimate."],
];

function Suppliers() {
  return (
    <section aria-labelledby="suppliers-title" className="px-5 py-24 sm:py-32">
      <Reveal className="mx-auto max-w-3xl text-center">
        <p className={eyebrow}>Who sells the power</p>
        <h2 id="suppliers-title" className={`${heading} mt-5`}>
          One meter, <span className="t-accent">any supplier.</span>
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-lg text-muted text-pretty">
          Wattify doesn&rsquo;t mind where the power comes from. It needs a meter it can read and switch, and a supplier
          who wants to be paid as the power flows.
        </p>
      </Reveal>
      <Reveal className="relative mx-auto mt-14 max-w-6xl border border-border">
        <Corners />
        <ul className="grid gap-px bg-border md:grid-cols-3">
          {SUPPLIERS.map(([stage, title, text], i) => (
            <li key={title} className="flex flex-col bg-background p-6 sm:p-8">
              <span
                className={`self-start rounded-full px-2.5 py-0.5 text-xs font-medium ${i === 0 ? "bg-brand text-on-brand" : "border border-border text-muted"}`}
              >
                {stage}
              </span>
              <h3 className="mt-10 text-2xl font-medium tracking-tight">{title}</h3>
              <p className="mt-2 text-muted text-pretty">{text}</p>
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}

const QUESTIONS: [string, string][] = [
  [
    "Do I need to know anything about crypto?",
    "No. You pay an agent in cash and see everything in naira. CKB shows up only where it helps, like on a receipt.",
  ],
  [
    "Will I ever get an estimated bill?",
    "No. There is no bill to estimate: you pay for what your meter measures, a few seconds at a time, and every payment has a receipt you can check.",
  ],
  [
    "How is this different from a prepaid meter?",
    "There are no units to buy first and no token to type in. Your money stays in your own wallet until the power flows, you can cash out what you don't use, and every payment comes with a receipt.",
  ],
  [
    "What happens when my credit runs out?",
    "Your phone stops paying, the meter uses up the few seconds you paid ahead, and the power goes off. Top up with an agent and switch on again.",
  ],
  [
    "Can Wattify take money from my wallet?",
    "No. Only your phone holds the key, and it pays only your supplier's invoices, at the quoted price, inside the limit you set.",
  ],
  [
    "How do agents earn?",
    "Every payment goes through the agent's Fiber hub, which keeps 1%. It is tiny per payment and adds up over thousands of them a day. Receipts show it as the agent's fee.",
  ],
  [
    "Why is there a deposit?",
    "A Fiber channel needs some CKB locked on chain. In this demo our testnet treasury sends each home a refundable 170 CKB; in a real rollout the agent collects it in cash. It comes back when you cash out.",
  ],
  [
    "What is real and what is simulated?",
    "The payments are real Fiber payments between real nodes on the CKB testnet, each with a hash you can check. The meters, the appliances and the cash are simulated, and testnet CKB has no value.",
  ],
  [
    "Does it need the internet?",
    "Yes, a data connection while the power is on. If it drops, the power runs for the seconds already paid for, then goes off.",
  ],
  [
    "Which phones work?",
    "Phones whose passkeys can hold a wallet: Chrome on Android, or Safari on iOS 18 and later. Sign-up tells you if yours can't.",
  ],
];

function Questions() {
  return (
    <section aria-labelledby="faq-title" className="px-5 py-24 sm:py-32">
      <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-20">
        <Reveal>
          <h2 id="faq-title" className={heading}>
            Questions, <span className="t-accent">answered.</span>
          </h2>
          <p className="mt-5 max-w-sm text-lg text-muted text-pretty">
            Something else? The{" "}
            <a href={REPO} className="font-medium text-foreground underline underline-offset-4">
              README
            </a>{" "}
            explains every part.
          </p>
        </Reveal>
        <Reveal className="border-t border-border">
          {QUESTIONS.map(([question, answer]) => (
            <details key={question} className="group border-b border-border">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-6 py-4 text-lg font-medium [&::-webkit-details-marker]:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {question}
                <ChevronIcon className="size-5 shrink-0 text-muted transition-transform group-open:rotate-90" />
              </summary>
              <p className="max-w-2xl pb-5 text-muted text-pretty">{answer}</p>
            </details>
          ))}
        </Reveal>
      </div>
    </section>
  );
}

const FOOTER: [string, [string, string][]][] = [
  [
    "Wattify",
    [
      ["Create account", "/join"],
      ["Sign in", "/login"],
      ["How it works", "/how-it-works"],
    ],
  ],
  [
    "Partners",
    [
      ["Agent console", "/agent"],
      ["Operator dashboard", "/operator"],
    ],
  ],
  [
    "Project",
    [
      ["GitHub", REPO],
      ["How it uses Fiber", `${REPO}#how-wattify-uses-fiber`],
      ["Security", `${REPO}#security`],
    ],
  ],
];

function Closing() {
  return (
    <section aria-labelledby="closing-title" className="ink relative isolate overflow-hidden bg-background text-foreground">
      <div aria-hidden className="sky absolute inset-0 -z-10" />
      <div aria-hidden className="grain absolute inset-0 -z-10 opacity-20 mix-blend-overlay" />
      <Reveal className="mx-auto flex max-w-3xl flex-col items-center px-5 py-28 text-center sm:py-40">
        <h2 id="closing-title" className="t-display text-5xl leading-[1.02] text-balance sm:text-7xl">
          Switch on your <span className="t-accent text-brand">first watt-hour.</span>
        </h2>
        <p className="mt-6 max-w-md text-lg text-muted text-pretty">
          Make an account with a passkey. No password to remember and no seed phrase to write down.
        </p>
        <div className="mt-9 flex flex-col gap-2 sm:flex-row">
          <Link href="/join" className={primary}>
            Create account <ChevronIcon className="size-4 opacity-70" />
          </Link>
          <Link href="/login" className={secondary}>
            Sign in
          </Link>
        </div>
      </Reveal>

      <footer className="border-t border-border">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <Wordmark />
            <p className="mt-4 max-w-xs text-sm text-muted">
              Testnet demo. Meters and cash are simulated; every payment is a real Fiber payment on the CKB testnet.
            </p>
          </div>
          {FOOTER.map(([title, links]) => (
            <nav key={title} aria-label={title} className="text-sm">
              <p className="font-medium">{title}</p>
              <ul className="mt-4 flex flex-col gap-3 text-muted">
                {links.map(([label, href]) => (
                  <li key={label}>
                    {href.startsWith("/") ? (
                      <Link href={href} className="hover:text-foreground">
                        {label}
                      </Link>
                    ) : (
                      <a href={href} className="hover:text-foreground">
                        {label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <p className="mx-auto max-w-6xl px-5 pb-10 text-xs text-muted">
          Built for the Nervos Fiber Network hackathon, December 2026.
        </p>
      </footer>
    </section>
  );
}
