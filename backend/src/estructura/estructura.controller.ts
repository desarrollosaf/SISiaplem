import { Controller, Get, Param, ParseIntPipe, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { EstructuraService } from './estructura.service';

/** Estructura orgánica y lo que cada unidad resguarda. Solo administradores. */
@Controller('estructura')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIM')
export class EstructuraController {
  constructor(private readonly svc: EstructuraService) {}

  @Get('arbol')
  arbol() {
    return this.svc.arbol();
  }

  @Get('departamento/:id')
  departamento(@Param('id', ParseIntPipe) id: number) {
    return this.svc.departamento(id);
  }
}
