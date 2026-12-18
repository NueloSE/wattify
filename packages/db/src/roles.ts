// Creates or updates the api's database role from DATABASE_URL: it reads and writes rows, cannot change
// the schema, and can only add to the audit log. Runs as the owner (MIGRATION_DATABASE_URL); safe to rerun.
import pg from "pg";

const app = new URL(process.env.DATABASE_URL!);
const user = decodeURIComponent(app.username);
const owner = new pg.Client({ connectionString: process.env.MIGRATION_DATABASE_URL });
await owner.connect();

const { rows } = await owner.query<{ me: string }>("select current_user as me");
if (rows[0].me === user) throw new Error("DATABASE_URL must use the api's own role, not the owner");

const role = owner.escapeIdentifier(user);
const password = owner.escapeLiteral(decodeURIComponent(app.password));
const { rowCount } = await owner.query("select 1 from pg_roles where rolname = $1", [user]);
await owner.query(`${rowCount ? "alter" : "create"} role ${role} with login password ${password}`);
await owner.query(`
  grant usage on schema public to ${role};
  grant select, insert, update, delete on all tables in schema public to ${role};
  grant usage, select on all sequences in schema public to ${role};
  alter default privileges in schema public grant select, insert, update, delete on tables to ${role};
  alter default privileges in schema public grant usage, select on sequences to ${role};
  revoke update, delete, truncate on audit_log from ${role};
`);
await owner.end();
console.log(`${user}: rows only, no schema changes, audit log append-only`);
