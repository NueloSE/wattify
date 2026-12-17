import {
  startAuthentication, startRegistration, type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from "@simplewebauthn/browser";
import type { SessionUser } from "@wattify/shared";
import { api } from "./api";

export async function createAccount(displayName: string, inviteCode?: string) {
  const optionsJSON = await api<PublicKeyCredentialCreationOptionsJSON>("/auth/register/options", {
    displayName,
    inviteCode: inviteCode || undefined,
  });
  const credential = await startRegistration({ optionsJSON });
  // The api asks for PRF when the passkey must also hold a household wallet.
  if (optionsJSON.extensions?.prf && !credential.clientExtensionResults.prf?.enabled) {
    throw new Error("This device's passkeys can't hold a Wattify wallet. Try Chrome on Android or Safari on iOS 18+.");
  }
  // PRF output is key material: it never leaves the browser.
  return api<SessionUser>("/auth/register/verify", { ...credential, clientExtensionResults: {} });
}

export async function signIn() {
  const optionsJSON = await api<PublicKeyCredentialRequestOptionsJSON>("/auth/login/options", {});
  const credential = await startAuthentication({ optionsJSON });
  return api<SessionUser>("/auth/login/verify", { ...credential, clientExtensionResults: {} });
}

export function passkeyError(error: unknown) {
  if (error instanceof Error && error.name === "NotAllowedError") return "Passkey request was cancelled or timed out.";
  return error instanceof Error ? error.message : "Something went wrong. Try again.";
}
