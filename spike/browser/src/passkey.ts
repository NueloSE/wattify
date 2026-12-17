// Household keys come from a passkey via the WebAuthn PRF extension. The PRF salt is fixed,
// so the synced passkey alone recovers the same keys on any device; the browser stores nothing.
const SALT = new TextEncoder().encode("wattify/household-node/v1");
const INFO = new TextEncoder().encode("wattify fiber+ckb keys");

export type NodeKeys = { fiberKey: Uint8Array; ckbKey: Uint8Array };

const prf = { eval: { first: SALT } } as AuthenticationExtensionsPRFInputs;

async function deriveKeys(secret: BufferSource): Promise<NodeKeys> {
  const ikm = await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveBits"]);
  const bits = new Uint8Array(
    await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32), info: INFO }, ikm, 512),
  );
  return { fiberKey: bits.slice(0, 32), ckbKey: bits.slice(32) };
}

function prfResult(cred: Credential | null) {
  return (cred as PublicKeyCredential | null)?.getClientExtensionResults().prf?.results?.first;
}

export async function unlock(): Promise<NodeKeys> {
  const cred = await navigator.credentials.get({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      userVerification: "required",
      extensions: { prf },
    },
  });
  const secret = prfResult(cred);
  if (!secret) throw new Error("this passkey does not support the PRF extension");
  return deriveKeys(secret);
}

export async function create(name: string): Promise<NodeKeys> {
  const cred = await navigator.credentials.create({
    publicKey: {
      rp: { name: "Wattify" },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name, displayName: name },
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
      authenticatorSelection: { residentKey: "required", userVerification: "required" },
      extensions: { prf },
    },
  });
  // Some authenticators only evaluate PRF on get(), not on create().
  const secret = prfResult(cred);
  return secret ? deriveKeys(secret) : unlock();
}
