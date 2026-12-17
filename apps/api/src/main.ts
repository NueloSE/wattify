import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import cookieParser from "cookie-parser";
import { AppModule } from "./app.module.js";
import { ENV, type Env } from "./env.js";

const app = await NestFactory.create<NestExpressApplication>(AppModule);
const env = app.get<Env>(ENV);

// Requests arrive through the web server on the same machine; take the client IP it forwards.
app.set("trust proxy", "loopback");
app.use(cookieParser(env.SESSION_SECRET));
app.setGlobalPrefix("api");
app.enableShutdownHooks();
await app.listen(env.PORT, "127.0.0.1");
