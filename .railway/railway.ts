import { defineRailway, github, preserve, project, service, volume } from "railway/iac";

// Wattify on Railway (docs/RUNBOOK.md, "Railway"): Caddy in front of web and api, as in Compose, and the
// Fiber nodes with their data on a volume. Values marked fromDotenv are set from .env with
// `railway variable set --stdin`, so no secret is ever written here.
const REPO = "NueloSE/wattify";
const EUROPE = "europe-west4"; // Amsterdam, the closest region to Nigeria
const ALWAYS_ON = { replicas: { [EUROPE]: 1 }, deploy: { restartPolicyType: "ALWAYS" as const } };
const fromDotenv = (...names: string[]) => Object.fromEntries(names.map((name) => [name, preserve()]));
// A change here redeploys the app; only infra/fiber/ redeploys (and so restarts) the nodes.
const appFiles = (app: string) => [`/apps/${app}/**`, "/packages/**", "/package.json", "/pnpm-lock.yaml", "/pnpm-workspace.yaml"];

export default defineRailway(() => {
  // Only the hub's WebSocket (8231) gets a public domain; the RPC ports stay on the private network.
  const nodes = service("fiber-nodes", {
    ...ALWAYS_ON,
    source: github(REPO, { branch: "main", rootDirectory: "infra/fiber" }),
    build: { builder: "DOCKERFILE", watchPatterns: ["/infra/fiber/**"] },
    // As Railway created it: its zone in Amsterdam and Hobby's 5 GB. Another value is a destructive change.
    volumeMounts: {
      "/data": { ...volume("fiber-data", { region: "europe-west4-drams3a", sizeMB: 5000 }), backupSchedules: ["DAILY"] },
    },
    env: {
      RAILWAY_RUN_UID: "0", // the volume belongs to root; start.sh hands it to the fiber user
      RAILWAY_DEPLOYMENT_DRAINING_SECONDS: "60", // time to save between SIGTERM and SIGKILL (default 0)
      RPC_HOST: "0.0.0.0",
      ...fromDotenv(
        "HUB_KEY_PASSWORD",
        "OPERATOR_KEY_PASSWORD",
        "HUB_BISCUIT_PUBLIC_KEY",
        "OPERATOR_BISCUIT_PUBLIC_KEY",
        "HUB_ADMIN_TOKEN",
        "OPERATOR_ADMIN_TOKEN",
      ),
    },
  });

  const api = service("api", {
    ...ALWAYS_ON,
    source: github(REPO, { branch: "main" }),
    build: { builder: "DOCKERFILE", dockerfilePath: "apps/api/Dockerfile", watchPatterns: appFiles("api") },
    healthcheck: "/api/health",
    env: {
      HOST: "0.0.0.0",
      PORT: "4000",
      APP_ORIGIN: "https://${{caddy.RAILWAY_PUBLIC_DOMAIN}}",
      HUB_PUBLIC_HOST: nodes.env.RAILWAY_PUBLIC_DOMAIN,
      HUB_RPC_URL: "http://fiber-nodes.railway.internal:8227",
      OPERATOR_RPC_URL: "http://fiber-nodes.railway.internal:8237",
      ...fromDotenv(
        "DATABASE_URL",
        "SESSION_SECRET",
        "HUB_RPC_TOKEN",
        "OPERATOR_RPC_TOKEN",
        "AGENT_INVITE_CODE",
        "OPERATOR_INVITE_CODE",
        "TREASURY_KEY",
      ),
    },
  });

  const web = service("web", {
    ...ALWAYS_ON,
    source: github(REPO, { branch: "main" }),
    build: { builder: "DOCKERFILE", dockerfilePath: "apps/web/Dockerfile", watchPatterns: appFiles("web") },
    healthcheck: "/",
    env: {
      PORT: "3000",
      HUB_PUBLIC_HOST: nodes.env.RAILWAY_PUBLIC_DOMAIN, // the page CSP allows the hub's WebSocket
      ...fromDotenv("NEXT_PUBLIC_OPERATOR_PUBKEY"), // a build argument, not a secret
    },
  });

  const caddy = service("caddy", {
    ...ALWAYS_ON,
    source: github(REPO, { branch: "main", rootDirectory: "infra/caddy" }),
    build: { builder: "DOCKERFILE", watchPatterns: ["/infra/caddy/**"] },
    env: {
      HUB_PUBLIC_HOST: nodes.env.RAILWAY_PUBLIC_DOMAIN,
      API_UPSTREAM: "api.railway.internal:4000",
      WEB_UPSTREAM: "web.railway.internal:3000",
      // Only Railway's edge reaches Caddy (no TCP proxy, no service calls it), and it sets X-Real-IP on every request.
      TRUSTED_PROXIES: "0.0.0.0/0 ::/0",
      CLIENT_IP_HEADER: "X-Real-IP",
    },
  });

  return project("wattify", {
    resources: [nodes, api, web, caddy],
    // Set and cleared with `railway variable` around maintenance (start.sh); never applied from here.
    variables: { ignore: ["fiber-nodes/NODES_PAUSED"] },
  });
});
