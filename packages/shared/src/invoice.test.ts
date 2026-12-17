import { invoiceProblems, type InvoiceExpectation, type ParsedInvoice } from "./invoice.js";

// A real parse_invoice result from the operator node (testnet).
const invoice: ParsedInvoice = {
  currency: "Fibt",
  amount: "0xcb9d0",
  data: {
    timestamp: "0x1a283bd59e9",
    payment_hash: "0x48323820533d480fbfbbc5da39b9854a97dd761c2cf841825d78d367041ada72",
    attrs: [
      { expiry_time: "0x78" },
      { feature: ["TRAMPOLINE_ROUTING_OPTIONAL"] },
      { final_htlc_minimum_expiry_delta: "0x927c00" },
      { payee_public_key: "039ff420ac3db6c2c2c4002767b1239bb0080877499fe8f102ae3bd43e78b50b33" },
    ],
  },
};

const expected: InvoiceExpectation = {
  currency: "Fibt",
  amount: 834_000n,
  paymentHash: invoice.data.payment_hash,
  operatorPubkey: "039ff420ac3db6c2c2c4002767b1239bb0080877499fe8f102ae3bd43e78b50b33",
  capPerPayment: 1_000_000n,
  now: 0x1a283bd59e9 + 1000,
};

describe("invoiceProblems", () => {
  it("accepts the operator's invoice for the quoted amount", () => {
    expect(invoiceProblems(invoice, expected)).toEqual([]);
  });

  it.each([
    ["another network", { currency: "Fibb" as const }, "wrong network (Fibt)"],
    ["a different amount", { amount: 834_001n }, "amount 834000 is not the quoted 834001"],
    ["an amount above the cap", { capPerPayment: 833_999n }, "amount is above your spending cap"],
    ["another payee", { operatorPubkey: "02" + "ab".repeat(32) }, "invoice is not from the operator"],
    ["another payment hash", { paymentHash: "0x" + "00".repeat(32) }, "payment hash does not match"],
    ["an expired invoice", { now: 0x1a283bd59e9 + 120_000 }, "invoice has expired"],
  ])("rejects %s", (_, change, problem) => {
    expect(invoiceProblems(invoice, { ...expected, ...change })).toEqual([problem]);
  });

  it("rejects an invoice without a payee", () => {
    const noPayee = { ...invoice, data: { ...invoice.data, attrs: invoice.data.attrs.slice(0, 3) } };
    expect(invoiceProblems(noPayee, expected)).toEqual(["invoice is not from the operator"]);
  });
});
