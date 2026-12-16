import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { SequelizeModule } from '@nestjs/sequelize';
import { ModelHasRole } from '../models/model-has-role.model';
import { RoleModel } from '../models/role.model';
import { ModelHasPermission } from '../models/model-has-permission.model';
import { PermissionModel } from '../models/permission.model';
import { UsersSafs } from '../models/users-safs.model';
import { SUsuario } from '../models/s-usuario.model';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { jwtSecret } from './jwt-secret';
import { JwtStrategy } from './jwt.strategy';

@Module({
  imports: [
    PassportModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => ({
        secret: jwtSecret(cfg),
        signOptions: { expiresIn: '8h' },
      }),
    }),
    SequelizeModule.forFeature([UsersSafs, SUsuario], 'saf'),
    SequelizeModule.forFeature([ModelHasRole, RoleModel, ModelHasPermission, PermissionModel]),
  ],
  controllers: [AuthController],
  // APP_GUARD: todo el backend exige sesión, salvo lo marcado con @Public().
  providers: [AuthService, JwtStrategy, { provide: APP_GUARD, useClass: JwtAuthGuard }],
  exports: [AuthService, JwtModule],
})
export class AuthModule {}
