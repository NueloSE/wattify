// Copies each Fiber node's newest backup out of the Docker volume, encrypted to BACKUP_AGE_RECIPIENT,
// into backups/ (PLAN §6.5). fnn v0.10.1 writes a consistent backup (database checkpoint, encrypted key,
// node identity) within a minute of every channel change and daily. Copy backups/ off this machine;
// the age identity that decrypts them is kept offline, and the key passwords are not in the backup.
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, renameSync } from "node:fs";

const recipient = process.env.BACKUP_AGE_RECIPIENT;
if (!recipient) throw new Error("Set BACKUP_AGE_RECIPIENT in .env: the public key of the offline age identity");
const dir = new URL("../backups/", import.meta.url).pathname;
mkdirSync(dir, { recursive: true });
const sh = (cmd) => execSync(cmd, { encoding: "utf8", shell: "/bin/bash" }).trim();
// A shell in the nodes' container: Docker on this machine, or Railway's (`pnpm backup --railway`).
const nodes = process.argv.includes("--railway") ? "railway ssh --service fiber-nodes --" : "docker exec wattify-fiber-nodes-1 sh -c";

for (const node of ["hub", "operator"]) {
  const root = `/data/${node}/fiber/backups`;
  // fnn copies the keys in after the checkpoint, so skip a backup that is still being written.
  const ts = sh(
    `${nodes} 'cd ${root} && for d in $(ls -r); do [ -e $d/key ] && [ -e $d/sk ] && echo $d && break; done'`,
  );
  const out = `${dir}${node}-${ts}.tar.gz.age`;
  if (existsSync(out)) {
    console.log(`${out} (already saved)`);
    continue;
  }
  sh(`set -o pipefail; ${nodes} 'tar -C ${root} -cz ${ts}' | age -r ${recipient} -o ${out}.part`);
  renameSync(`${out}.part`, out);
  console.log(out);
}
