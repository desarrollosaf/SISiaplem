import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';

const crear = (roles: string[]) => {
  const usuario = {
    id: 1,
    rfc: 'XXXX000000',
    name: 'Prueba',
    email: null,
    password: bcrypt.hashSync('correcta', 4),
  };
  const modelo = (m: object) => m as never;
  return new AuthService(
    modelo({ findOne: () => Promise.resolve(usuario) }),
    modelo({}),
    modelo({
      findAll: () => Promise.resolve(roles.map((name) => ({ role: { name } }))),
    }),
    modelo({}),
    modelo({ findAll: () => Promise.resolve([]) }),
    modelo({}),
    new JwtService({ secret: 'solo-para-pruebas' }),
  );
};

describe('AuthService.login', () => {
  it('entrega token a un usuario con rol', async () => {
    const res = await crear(['RAT']).login('XXXX000000', 'correcta');
    expect(res.access_token).toBeTruthy();
    expect(res.user.roles).toEqual(['RAT']);
  });

  it('rechaza una contraseña incorrecta', async () => {
    await expect(crear(['RAT']).login('XXXX000000', 'otra')).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('no entrega token a quien no tiene roles', async () => {
    await expect(crear([]).login('XXXX000000', 'correcta')).rejects.toThrow(
      ForbiddenException,
    );
  });
});
