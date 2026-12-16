import {
  HttpException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, createHmac, timingSafeEqual } from 'crypto';
import { jwtSecret } from '../auth/jwt-secret';

const LARGO_MINIMO = 32;
const DURACION_SEGUNDOS = 60 * 60;
const AUDIENCIA = 'api-externa';

const hash = (texto: string) => createHash('sha256').update(texto).digest();

export type SolicitudToken = {
  grant_type?: unknown;
  client_id?: unknown;
  client_secret?: unknown;
};

/** Formato de error que esperan las librerías de OAuth 2.0. */
const errorOAuth = (status: number, error: string, descripcion: string) =>
  new HttpException({ error, error_description: descripcion }, status);

function leerBasic(
  autorizacion?: string,
): { id: string; secreto: string } | null {
  const codificado = /^Basic +(\S+)$/i.exec(autorizacion ?? '')?.[1];
  if (!codificado) return null;
  const [id, ...resto] = Buffer.from(codificado, 'base64')
    .toString('utf8')
    .split(':');
  return { id, secreto: resto.join(':') };
}

/**
 * Cuentas de otros sistemas. Van en API_EXTERNA_USUARIOS con el formato
 * `client_id:client_secret,otro:secreto`; si no hay ninguna, no entra nadie.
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
          `Se ignoró una cuenta de API_EXTERNA_USUARIOS: debe ser client_id:client_secret, con un secreto de al menos ${LARGO_MINIMO} caracteres.`,
        );
        continue;
      }
      this.cuentas.set(usuario, hash(password));
    }
  }

  /** Las credenciales pueden venir en el formulario o en `Authorization: Basic`, como permite el estándar. */
  emitirToken(solicitud: SolicitudToken, autorizacion?: string) {
    if (!solicitud.grant_type) {
      throw errorOAuth(400, 'invalid_request', 'Falta grant_type.');
    }
    if (solicitud.grant_type !== 'client_credentials') {
      throw errorOAuth(
        400,
        'unsupported_grant_type',
        'Solo se admite client_credentials.',
      );
    }

    const { id, secreto } = leerBasic(autorizacion) ?? {
      id: solicitud.client_id,
      secreto: solicitud.client_secret,
    };
    const esperado = typeof id === 'string' ? this.cuentas.get(id) : undefined;
    const valido =
      !!esperado &&
      typeof secreto === 'string' &&
      timingSafeEqual(esperado, hash(secreto));
    if (!valido) {
      this.logger.warn('Intento de acceso rechazado.');
      throw errorOAuth(
        401,
        'invalid_client',
        'client_id o client_secret incorrectos.',
      );
    }
    return {
      access_token: this.jwt.sign(
        { sub: id },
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
        'Token inválido o vencido. Solicita uno nuevo.',
      );
    }
    return usuario;
  }
}
