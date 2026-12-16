import { HttpException, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ExternoAuthService } from './externo-auth.service';

const SECRETO = 'secreto-de-sesiones-solo-para-pruebas';
const CLAVE = 'a'.repeat(40);
const OTRA = 'b'.repeat(40);
const jwt = new JwtService({ secret: SECRETO });

const crear = (cuentas?: string) =>
  new ExternoAuthService(
    new ConfigService({ JWT_SECRET: SECRETO, API_EXTERNA_USUARIOS: cuentas }),
    jwt,
  );

const pedir = (
  auth: ExternoAuthService,
  client_id: unknown,
  client_secret: unknown,
) =>
  auth.emitirToken({
    grant_type: 'client_credentials',
    client_id,
    client_secret,
  });

const error = (accion: () => unknown) => {
  try {
    accion();
  } catch (e) {
    const http = e as HttpException;
    return [http.getStatus(), (http.getResponse() as { error: string }).error];
  }
  return 'sin error';
};
const CLIENTE_INVALIDO = [401, 'invalid_client'];

describe('ExternoAuthService', () => {
  beforeAll(() => {
    Logger.overrideLogger(false);
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('entrega un token que después se reconoce', () => {
    const auth = crear(`osfem:${CLAVE}, otro:${OTRA}`);
    expect(auth.verificar(pedir(auth, 'osfem', CLAVE).access_token)).toBe(
      'osfem',
    );
    expect(auth.verificar(pedir(auth, 'otro', OTRA).access_token)).toBe('otro');
  });

  it.each([
    ['osfem', OTRA],
    ['OTRO', CLAVE],
    ['osfem', undefined],
    [undefined, undefined],
    [{ a: 1 }, [CLAVE]],
  ])('rechaza el acceso con %p / %p', (usuario, password) => {
    expect(
      error(() => pedir(crear(`osfem:${CLAVE}`), usuario, password)),
    ).toEqual(CLIENTE_INVALIDO);
  });

  it.each([undefined, '', ',', 'osfem:', 'osfem:corta', CLAVE])(
    'no deja entrar a nadie si la configuración es %p',
    (cuentas) => {
      const auth = crear(cuentas);
      for (const password of ['', 'corta', CLAVE]) {
        expect(error(() => pedir(auth, 'osfem', password))).toEqual(
          CLIENTE_INVALIDO,
        );
        expect(error(() => pedir(auth, '', password))).toEqual(
          CLIENTE_INVALIDO,
        );
      }
    },
  );

  it('acepta las credenciales en Authorization: Basic', () => {
    const auth = crear(`osfem:${CLAVE}`);
    const basic = (texto: string) =>
      `Basic ${Buffer.from(texto).toString('base64')}`;
    const solicitud = { grant_type: 'client_credentials' };
    expect(
      auth.verificar(
        auth.emitirToken(solicitud, basic(`osfem:${CLAVE}`)).access_token,
      ),
    ).toBe('osfem');
    expect(
      error(() => auth.emitirToken(solicitud, basic(`osfem:${OTRA}`))),
    ).toEqual(CLIENTE_INVALIDO);
  });

  it('solo admite client_credentials', () => {
    const auth = crear(`osfem:${CLAVE}`);
    const cuenta = { client_id: 'osfem', client_secret: CLAVE };
    expect(error(() => auth.emitirToken(cuenta))).toEqual([
      400,
      'invalid_request',
    ]);
    expect(
      error(() => auth.emitirToken({ ...cuenta, grant_type: 'password' })),
    ).toEqual([400, 'unsupported_grant_type']);
  });

  it('no mezcla sus tokens con los de las sesiones del sistema', () => {
    const auth = crear(`osfem:${CLAVE}`);
    expect(
      () => void jwt.verify(pedir(auth, 'osfem', CLAVE).access_token),
    ).toThrow();
    expect(() =>
      auth.verificar(jwt.sign({ sub: 'osfem' }, { audience: 'api-externa' })),
    ).toThrow(UnauthorizedException);
  });

  it('rechaza tokens vencidos, ausentes o de cuentas retiradas', () => {
    const auth = crear(`osfem:${CLAVE}`);
    const token = pedir(auth, 'osfem', CLAVE).access_token;
    expect(() => auth.verificar(null)).toThrow(UnauthorizedException);
    expect(() => crear(`otro:${OTRA}`).verificar(token)).toThrow(
      UnauthorizedException,
    );
    jest.useFakeTimers({ now: Date.now() + 61 * 60 * 1000 });
    expect(() => auth.verificar(token)).toThrow(UnauthorizedException);
  });
});
