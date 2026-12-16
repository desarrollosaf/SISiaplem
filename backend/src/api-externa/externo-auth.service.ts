import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, createHmac, timingSafeEqual } from 'crypto';
import { jwtSecret } from '../auth/jwt-secret';

const LARGO_MINIMO = 32;
const DURACION_SEGUNDOS = 60 * 60;
const AUDIENCIA = 'api-externa';

const hash = (texto: string) => createHash('sha256').update(texto).digest();

/**
 * Cuentas de otros sistemas. Van en API_EXTERNA_USUARIOS con el formato
 * `usuario:contraseña,otro:contraseña`; si no hay ninguna, no entra nadie.
 */
@Injectable()
export class ExternoAuthService {
  private readonly logger = new Logger('ApiExterna');
  private readonly cuentas = new Map<string, Buffer>();
  // Llave distinta a la de las sesiones: estos tokens no abren las rutas internas, ni al revés.
  private readonly secreto: string;

  constructor(
    config: ConfigService,
    private readonly jwt: JwtService,
  ) {
    this.secreto = createHmac('sha256', jwtSecret(config))
      .update(AUDIENCIA)
      .digest('hex');

    for (const entrada of config
      .get<string>('API_EXTERNA_USUARIOS', '')
      .split(',')) {
      if (!entrada.trim()) continue;
      const separador = entrada.indexOf(':');
      const usuario = entrada.slice(0, Math.max(separador, 0)).trim();
      const password = entrada.slice(separador + 1).trim();
      if (!usuario || password.length < LARGO_MINIMO) {
        this.logger.warn(
          `Se ignoró una cuenta de API_EXTERNA_USUARIOS: debe ser usuario:contraseña, con al menos ${LARGO_MINIMO} caracteres de contraseña.`,
        );
        continue;
      }
      this.cuentas.set(usuario, hash(password));
    }
  }

  login(usuario: unknown, password: unknown) {
    const esperado =
      typeof usuario === 'string' ? this.cuentas.get(usuario) : undefined;
    const valido =
      !!esperado &&
      typeof password === 'string' &&
      timingSafeEqual(esperado, hash(password));
    if (!valido) {
      this.logger.warn('Intento de acceso rechazado.');
      throw new UnauthorizedException('Usuario o contraseña incorrectos.');
    }
    return {
      access_token: this.jwt.sign(
        { sub: usuario },
        {
          secret: this.secreto,
          audience: AUDIENCIA,
          expiresIn: DURACION_SEGUNDOS,
        },
      ),
      token_type: 'Bearer',
      expires_in: DURACION_SEGUNDOS,
    };
  }

  /** Devuelve el usuario del token. Una cuenta retirada deja de entrar aunque su token siga vigente. */
  verificar(token: string | null): string {
    let usuario: string | undefined;
    try {
      usuario = this.jwt.verify<{ sub: string }>(token ?? '', {
        secret: this.secreto,
        audience: AUDIENCIA,
      }).sub;
    } catch {
      // Se responde igual que con una cuenta inexistente.
    }
    if (!usuario || !this.cuentas.has(usuario)) {
      throw new UnauthorizedException(
        'Token inválido o vencido. Inicia sesión de nuevo.',
      );
    }
    return usuario;
  }
}
