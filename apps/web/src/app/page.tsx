import Link from "next/link";
import { button } from "@/components/button";

export default function Landing() {
  return (
    <>
      <p className="font-semibold tracking-tight">Wattify</p>
      <section className="my-auto py-12">
        <h1 className="text-4xl font-semibold tracking-tight text-balance">Solar power, paid by the watt-hour.</h1>
        <p className="mt-4 text-lg text-muted text-pretty">
          Your phone pays the mini-grid a few naira at a time over the Fiber Network, only while your power is on.
        </p>
        <div className="mt-8 flex flex-col gap-3">
          <Link href="/join" className={button()}>
            Create account
          </Link>
          <Link href="/login" className={button("secondary")}>
            Sign in
          </Link>
        </div>
      </section>
      <p className="text-sm text-muted">Testnet demo. Meters are simulated.</p>
    </>
  );
}
