import { ConfigService } from '@nestjs/config';

/** Sin JWT_SECRET el backend no arranca: un valor por defecto permitiría falsificar tokens. */
export function jwtSecret(config: ConfigService): string {
  const secreto = config.get<string>('JWT_SECRET');
  if (!secreto)
    throw new Error(
      'Falta JWT_SECRET en backend/.env (openssl rand -base64 48).',
    );
  return secreto;
}
