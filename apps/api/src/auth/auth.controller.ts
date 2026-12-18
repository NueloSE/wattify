import { BadRequestException, Body, Controller, Get, HttpCode, Post, Req, Res, UseGuards } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { AuthenticationBody, RegisterOptionsBody, RegistrationBody, type SessionUser } from "@wattify/shared";
import type { Request, Response } from "express";
import { AUTH_LIMIT } from "../throttle.js";
import { ZodPipe } from "../zod.pipe.js";
import { AuthService } from "./auth.service.js";
import { clearSession, setCeremony, setSession, takeCeremony } from "./session.js";
import { CurrentUser, SessionGuard } from "./session.guard.js";

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post("register/options")
  @Throttle(AUTH_LIMIT)
  @HttpCode(200)
  async registerOptions(
    @Body(new ZodPipe(RegisterOptionsBody)) body: RegisterOptionsBody,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { options, ceremony } = await this.auth.registrationOptions(body);
    setCeremony(res, ceremony);
    return options;
  }

  @Post("register/verify")
  @Throttle(AUTH_LIMIT)
  @HttpCode(200)
  async register(
    @Body(new ZodPipe(RegistrationBody)) body: RegistrationBody,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.auth.register(this.ceremony(req, res), body);
    setSession(res, user.id);
    return user;
  }

  @Post("login/options")
  @Throttle(AUTH_LIMIT)
  @HttpCode(200)
  async loginOptions(@Res({ passthrough: true }) res: Response) {
    const { options, ceremony } = await this.auth.loginOptions();
    setCeremony(res, ceremony);
    return options;
  }

  @Post("login/verify")
  @Throttle(AUTH_LIMIT)
  @HttpCode(200)
  async login(
    @Body(new ZodPipe(AuthenticationBody)) body: AuthenticationBody,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.auth.login(this.ceremony(req, res), body);
    setSession(res, user.id);
    return user;
  }

  @Post("logout")
  @HttpCode(204)
  logout(@Res({ passthrough: true }) res: Response) {
    clearSession(res);
  }

  @Get("me")
  @UseGuards(SessionGuard)
  me(@CurrentUser() user: SessionUser) {
    return user;
  }

  private ceremony(req: Request, res: Response) {
    const ceremony = takeCeremony(req, res);
    if (!ceremony) throw new BadRequestException("Passkey request expired; try again");
    return ceremony;
  }
}
