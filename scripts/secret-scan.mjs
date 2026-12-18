// Looks for every secret in .env inside the built images and the running stack's logs. The images are
// built without .env and get secrets only at runtime, so a hit there means one was baked in (for
// wattify-web, possibly into the browser bundle). Prints key names, never values.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseEnv } from "node:util";

const IMAGES = ["wattify-web", "wattify-api"];
const PUBLIC = /^(APP_ORIGIN|HUB_PUBLIC_HOST|NEXT_PUBLIC_.+|.+_BISCUIT_PUBLIC_KEY|BACKUP_AGE_RECIPIENT)$/;

const env = parseEnv(readFileSync(new URL("../.env", import.meta.url), "utf8"));
const keys = Object.keys(env).filter((key) => !PUBLIC.test(key));
const secrets = keys.flatMap((key) => {
  const value = env[key];
  const forms = [value];
  if (value.startsWith("0x")) forms.push(value.slice(2));
  if (URL.canParse(value)) forms.push(decodeURIComponent(new URL(value).password));
  return forms.filter(Boolean).map((form) => [key, Buffer.from(form)]);
});

let hits = 0;
function check(place, bytes) {
  for (const [key, secret] of secrets) {
    if (!bytes.includes(secret)) continue;
    console.log(`FAIL ${key} in ${place}`);
    hits++;
  }
}

const scanned = [];
for (const image of IMAGES) {
  const dir = mkdtempSync(join(tmpdir(), "secret-scan-"));
  const container = execFileSync("docker", ["create", image], { encoding: "utf8" }).trim();
  try {
    execFileSync("docker", ["cp", `${container}:/app`, dir]);
    const files = readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile());
    for (const file of files) {
      const path = join(file.parentPath, file.name);
      check(`${image}:${path.slice(dir.length)}`, readFileSync(path));
    }
    scanned.push(`${files.length} files of ${image}`);
  } finally {
    execFileSync("docker", ["rm", container]);
    rmSync(dir, { recursive: true, force: true });
  }
}

const running = execFileSync("docker", ["ps", "--filter", "label=com.docker.compose.project=wattify", "--format", "{{.Names}}"], {
  encoding: "utf8",
}).split("\n").filter(Boolean);
for (const name of running) {
  const { stdout, stderr } = spawnSync("docker", ["logs", name], { maxBuffer: 1 << 30 });
  check(`logs of ${name}`, Buffer.concat([stdout, stderr]));
}
scanned.push(`the logs of ${running.length} containers`);

if (hits) process.exitCode = 1;
else console.log(`ok   none of ${keys.length} secrets in ${scanned.join(", ")}`);
