import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
} from '@nestjs/common';
import type { Request } from 'express';
import { ExtractJwt } from 'passport-jwt';
import { ExternoAuthService } from './externo-auth.service';

const leerToken = ExtractJwt.fromAuthHeaderAsBearerToken();

@Injectable()
export class ExternoGuard implements CanActivate {
  private readonly logger = new Logger('ApiExterna');

  constructor(private readonly auth: ExternoAuthService) {}

  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest<Request>();
    const usuario = this.auth.verificar(leerToken(req));
    this.logger.log(`${usuario} consultó ${req.path}`);
    return true;
  }
}
