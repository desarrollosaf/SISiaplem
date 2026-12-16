import { JwtService } from '@nestjs/jwt';
import type { NextFunction, Request, Response } from 'express';
import { ExtractJwt } from 'passport-jwt';

const leerToken = ExtractJwt.fromAuthHeaderAsBearerToken();

/** Los archivos estáticos no pasan por los guards de Nest: aquí se les exige la misma sesión. */
export const protegerArchivos =
  (jwt: JwtService) => (req: Request, res: Response, next: NextFunction) => {
    try {
      jwt.verify(leerToken(req) ?? '');
    } catch {
      res.status(401).json({ message: 'Unauthorized', statusCode: 401 });
      return;
    }
    next();
  };
