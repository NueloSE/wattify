import { Global, Module } from "@nestjs/common";
import { ENV, type Env } from "../env.js";
import { FiberRpc, HUB, OPERATOR } from "./fiber-rpc.js";

@Global()
@Module({
  providers: [
    { provide: HUB, inject: [ENV], useFactory: (env: Env) => new FiberRpc(env.HUB_RPC_URL, env.HUB_RPC_TOKEN) },
    {
      provide: OPERATOR,
      inject: [ENV],
      useFactory: (env: Env) => new FiberRpc(env.OPERATOR_RPC_URL, env.OPERATOR_RPC_TOKEN),
    },
  ],
  exports: [HUB, OPERATOR],
})
export class FiberModule {}
