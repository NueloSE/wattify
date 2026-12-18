import { z } from "zod";

const Env = z.object({
  DATABASE_URL: z.url(),
  SESSION_SECRET: z.string().min(32),
  // The site users open; passkeys are bound to its hostname.
  APP_ORIGIN: z.url(),
  // Public hostname of the hub's WebSocket listener (the hub tunnel in stage A).
  HUB_PUBLIC_HOST: z.string().min(1),
  HUB_RPC_URL: z.url().default("http://127.0.0.1:8227"),
  OPERATOR_RPC_URL: z.url().default("http://127.0.0.1:8237"),
  HUB_RPC_TOKEN: z.string().min(1),
  OPERATOR_RPC_TOKEN: z.string().min(1),
  // Registering with one of these codes creates an agent or operator account instead of a household.
  AGENT_INVITE_CODE: z.string().min(12),
  OPERATOR_INVITE_CODE: z.string().min(12),
  // Testnet wallet that funds each household's channel reserve.
  TREASURY_KEY: z.string().regex(/^0x[0-9a-f]{64}$/i),
  DEPOSITS_PER_DAY: z.coerce.number().int().positive().default(20),
  PORT: z.coerce.number().int().default(4000),
  // Loopback on a dev machine; 0.0.0.0 inside its container, where only Caddy can reach it.
  HOST: z.string().default("127.0.0.1"),
});

export type Env = z.infer<typeof Env> & { RP_ID: string };
export const ENV = Symbol("ENV");

export function loadEnv(source: NodeJS.ProcessEnv): Env {
  const env = Env.parse(source);
  return { ...env, RP_ID: new URL(env.APP_ORIGIN).hostname };
}
