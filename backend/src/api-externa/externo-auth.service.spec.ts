import { Logger, UnauthorizedException } from '@nestjs/common';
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

describe('ExternoAuthService', () => {
  beforeAll(() => {
    Logger.overrideLogger(false);
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('entrega un token que después se reconoce', () => {
    const auth = crear(`osfem:${CLAVE}, otro:${OTRA}`);
    expect(auth.verificar(auth.login('osfem', CLAVE).access_token)).toBe(
      'osfem',
    );
    expect(auth.verificar(auth.login('otro', OTRA).access_token)).toBe('otro');
  });

  it.each([
    ['osfem', OTRA],
    ['OTRO', CLAVE],
    ['osfem', undefined],
    [undefined, undefined],
    [{ a: 1 }, [CLAVE]],
  ])('rechaza el acceso con %p / %p', (usuario, password) => {
    expect(() => crear(`osfem:${CLAVE}`).login(usuario, password)).toThrow(
      UnauthorizedException,
    );
  });

  it.each([undefined, '', ',', 'osfem:', 'osfem:corta', CLAVE])(
    'no deja entrar a nadie si la configuración es %p',
    (cuentas) => {
      const auth = crear(cuentas);
      for (const password of ['', 'corta', CLAVE]) {
        expect(() => auth.login('osfem', password)).toThrow(
          UnauthorizedException,
        );
        expect(() => auth.login('', password)).toThrow(UnauthorizedException);
      }
    },
  );

  it('no mezcla sus tokens con los de las sesiones del sistema', () => {
    const auth = crear(`osfem:${CLAVE}`);
    expect(
      () => void jwt.verify(auth.login('osfem', CLAVE).access_token),
    ).toThrow();
    expect(() =>
      auth.verificar(jwt.sign({ sub: 'osfem' }, { audience: 'api-externa' })),
    ).toThrow(UnauthorizedException);
  });

  it('rechaza tokens vencidos, ausentes o de cuentas retiradas', () => {
    const auth = crear(`osfem:${CLAVE}`);
    const token = auth.login('osfem', CLAVE).access_token;
    expect(() => auth.verificar(null)).toThrow(UnauthorizedException);
    expect(() => crear(`otro:${OTRA}`).verificar(token)).toThrow(
      UnauthorizedException,
    );
    jest.useFakeTimers({ now: Date.now() + 61 * 60 * 1000 });
    expect(() => auth.verificar(token)).toThrow(UnauthorizedException);
  });
});
