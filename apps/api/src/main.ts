import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import cookieParser from "cookie-parser";
import { AppModule } from "./app.module.js";
import { ENV, type Env } from "./env.js";

const app = await NestFactory.create<NestExpressApplication>(AppModule);
const env = app.get<Env>(ENV);

// Requests arrive through the dev server on this machine or Caddy on a private network, behind Railway's
// edge (100.64.0.0/10) in production; take the client address they forward (rate limits count per
// address), never one the client sent itself.
app.set("trust proxy", ["loopback", "uniquelocal", "100.64.0.0/10"]);
app.use(cookieParser(env.SESSION_SECRET));
app.setGlobalPrefix("api");
app.enableShutdownHooks();
await app.listen(env.PORT, env.HOST);
