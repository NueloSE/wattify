import {
  startAuthentication, startRegistration, type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from "@simplewebauthn/browser";
import type { SessionUser } from "@wattify/shared";
import { api } from "./api";

// A household's wallet keys come from its passkey through the WebAuthn PRF extension. The salt is
// fixed, so the same passkey recovers the same wallet on any device and the browser stores no key.
const PRF_SALT = new TextEncoder().encode("wattify/household-node/v1");
const HKDF_INFO = new TextEncoder().encode("wattify fiber+ckb keys");
const prf = { eval: { first: PRF_SALT } };

export interface WalletKeys {
  fiberKey: Uint8Array;
  ckbKey: Uint8Array;
}

async function deriveKeys(secret: ArrayBuffer | ArrayBufferView): Promise<WalletKeys> {
  const raw = Uint8Array.from(
    ArrayBuffer.isView(secret) ? new Uint8Array(secret.buffer, secret.byteOffset, secret.byteLength) : new Uint8Array(secret),
  );
  const ikm = await crypto.subtle.importKey("raw", raw, "HKDF", false, ["deriveBits"]);
  raw.fill(0);
  const bits = new Uint8Array(
    await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32), info: HKDF_INFO }, ikm, 512),
  );
  return { fiberKey: bits.slice(0, 32), ckbKey: bits.slice(32) };
}

async function signedIn(user: SessionUser, secret?: ArrayBuffer | ArrayBufferView) {
  return { user, keys: secret ? await deriveKeys(secret) : undefined };
}

export async function createAccount(displayName: string, inviteCode?: string) {
  const optionsJSON = await api<PublicKeyCredentialCreationOptionsJSON>("/auth/register/options", {
    displayName,
    inviteCode: inviteCode || undefined,
  });
  // The api asks for PRF when the passkey must also hold a household wallet.
  const wantsWallet = Boolean(optionsJSON.extensions?.prf);
  if (wantsWallet) optionsJSON.extensions = { ...optionsJSON.extensions, prf };
  const credential = await startRegistration({ optionsJSON });
  const output = credential.clientExtensionResults.prf;
  if (wantsWallet && !output?.enabled) {
    throw new Error("This device's passkeys can't hold a Wattify wallet. Try Chrome on Android or Safari on iOS 18+.");
  }
  // PRF output is key material: it never leaves the browser.
  const user = await api<SessionUser>("/auth/register/verify", { ...credential, clientExtensionResults: {} });
  // Some authenticators only evaluate PRF when signing in; the wallet then unlocks on first use.
  return signedIn(user, output?.results?.first);
}

/** One passkey prompt signs in and, for a household, unlocks the wallet. */
export async function signIn() {
  const optionsJSON = await api<PublicKeyCredentialRequestOptionsJSON>("/auth/login/options", {});
  optionsJSON.extensions = { ...optionsJSON.extensions, prf };
  const credential = await startAuthentication({ optionsJSON });
  const user = await api<SessionUser>("/auth/login/verify", { ...credential, clientExtensionResults: {} });
  return signedIn(user, credential.clientExtensionResults.prf?.results?.first);
}

export function passkeyError(error: unknown) {
  if (error instanceof Error && error.name === "NotAllowedError") return "Passkey request was cancelled or timed out.";
  return error instanceof Error ? error.message : "Something went wrong. Try again.";
}
