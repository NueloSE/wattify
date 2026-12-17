import { Global, Inject, Module, type OnApplicationShutdown } from "@nestjs/common";
import { createDb } from "@wattify/db";
import { ENV, type Env } from "./env.js";

export const DB = Symbol("DB");
const POOL = Symbol("POOL");
type Connection = ReturnType<typeof createDb>;

@Global()
@Module({
  providers: [
    { provide: POOL, inject: [ENV], useFactory: (env: Env) => createDb(env.DATABASE_URL) },
    { provide: DB, inject: [POOL], useFactory: ({ db }: Connection) => db },
  ],
  exports: [DB],
})
export class DbModule implements OnApplicationShutdown {
  constructor(@Inject(POOL) private readonly conn: Connection) {}

  async onApplicationShutdown() {
    await this.conn.pool.end();
  }
}
