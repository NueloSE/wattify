import { z } from "zod";

const Env = z.object({
  DATABASE_URL: z.url(),
  SESSION_SECRET: z.string().min(32),
  // The site users open; passkeys are bound to its hostname.
  APP_ORIGIN: z.url(),
  HUB_RPC_URL: z.url().default("http://127.0.0.1:8227"),
  OPERATOR_RPC_URL: z.url().default("http://127.0.0.1:8237"),
  // Registering with one of these codes creates an agent or operator account instead of a household.
  AGENT_INVITE_CODE: z.string().min(12),
  OPERATOR_INVITE_CODE: z.string().min(12),
  PORT: z.coerce.number().int().default(4000),
});

export type Env = z.infer<typeof Env> & { RP_ID: string };
export const ENV = Symbol("ENV");

export function loadEnv(source: NodeJS.ProcessEnv): Env {
  const env = Env.parse(source);
  return { ...env, RP_ID: new URL(env.APP_ORIGIN).hostname };
}
