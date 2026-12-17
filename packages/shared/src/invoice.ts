// What the household's browser checks before paying an invoice (PLAN §6.2).
// The shape is fnn's parse_invoice result; attribute keys are snake_case on the wire.

export interface ParsedInvoice {
  currency: string;
  amount?: string;
  data: {
    timestamp: string; // ms, hex
    payment_hash: string;
    attrs: Array<Record<string, unknown>>;
  };
}

export interface InvoiceExpectation {
  currency: "Fibt" | "Fibb";
  amount: bigint;
  paymentHash: string;
  operatorPubkey: string;
  capPerPayment: bigint;
  now: number; // ms
}

function attr(invoice: ParsedInvoice, key: string): unknown {
  return invoice.data.attrs.find((a) => key in a)?.[key];
}

/** Every reason not to pay this invoice; empty when it is safe to pay. */
export function invoiceProblems(invoice: ParsedInvoice, expected: InvoiceExpectation): string[] {
  const problems: string[] = [];
  const amount = BigInt(invoice.amount ?? 0);
  const payee = String(attr(invoice, "payee_public_key") ?? "").replace(/^0x/, "");
  const expirySeconds = Number(attr(invoice, "expiry_time") ?? 0);
  const expiresAt = Number(invoice.data.timestamp) + expirySeconds * 1000;

  if (invoice.currency !== expected.currency) problems.push(`wrong network (${invoice.currency})`);
  if (amount !== expected.amount) problems.push(`amount ${amount} is not the quoted ${expected.amount}`);
  if (amount > expected.capPerPayment) problems.push("amount is above your spending cap");
  if (payee !== expected.operatorPubkey.replace(/^0x/, "")) problems.push("invoice is not from the operator");
  if (invoice.data.payment_hash !== expected.paymentHash) problems.push("payment hash does not match");
  if (!expirySeconds || expiresAt <= expected.now) problems.push("invoice has expired");
  return problems;
}
