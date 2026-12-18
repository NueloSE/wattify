import Link from "next/link";
import { button, card } from "@/components/button";
import { Wordmark } from "@/components/logo";

export const metadata = { title: "How it works · Wattify" };

const STEPS = [
  ["Your agent tops you up", "Give cash to a Wattify agent near you. They send the same value to your wallet in seconds."],
  [
    "You switch on",
    "Pick what you are powering and tap Turn power on. Every 5 seconds your phone pays for the next few seconds of power.",
  ],
  [
    "You pay only for what you use",
    "Switch off, or close the app, and the payments stop. The power stops a few seconds later. You never owe, and unused credit stays on your meter.",
  ],
];

export default function HowItWorks() {
  return (
    <>
      <Link href="/" aria-label="Wattify home" className="self-start">
        <Wordmark />
      </Link>
      <article className="flex flex-col gap-6 py-8">
        <header>
          <h1 className="text-3xl font-semibold tracking-tight text-balance">How Wattify works</h1>
          <p className="mt-2 text-lg text-muted text-pretty">
            Your home pays for power a few naira at a time, as the meter measures it, only while the power is on.
          </p>
        </header>

        <ol className="flex flex-col gap-4">
          {STEPS.map(([title, text], i) => (
            <li key={title} className={`${card} flex gap-4`}>
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand font-bold text-on-brand">
                {i + 1}
              </span>
              <div>
                <h2 className="font-semibold">{title}</h2>
                <p className="mt-1 text-muted">{text}</p>
              </div>
            </li>
          ))}
        </ol>

        <section>
          <h2 className="text-xl font-semibold">Where your money goes</h2>
          <p className="mt-2 text-pretty">
            Each payment goes from your phone, through your agent&apos;s hub, to the mini-grid. The hub keeps a 1% fee
            for passing it on. These are Fiber Network payments on CKB, and your receipts list every one with its
            payment hash.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold">Your wallet is yours</h2>
          <p className="mt-2 text-pretty">
            Your wallet lives on your phone, opened with your fingerprint or face. Wattify never holds your keys. You
            can cash out at any time to your own CKB address.
          </p>
        </section>

        <section className={card}>
          <h2 className="font-semibold">What is real in this demo</h2>
          <ul className="mt-2 list-disc pl-5 text-pretty">
            <li>Real: the Fiber payments on the CKB testnet, your passkey wallet, the payment hashes and cash-out.</li>
            <li>Simulated: the meter and appliances, the cash you hand the agent, and the naira exchange rate.</li>
          </ul>
        </section>

        <Link href="/join" className={button("primary", "lg")}>
          Create account
        </Link>
      </article>
    </>
  );
}
