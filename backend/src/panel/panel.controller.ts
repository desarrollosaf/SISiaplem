import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { PanelService } from './panel.service';

@Controller('panel')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PanelController {
  constructor(private readonly panel: PanelService) {}

  /** Cifras del tablero y de Reportes. Global para ADMIM/RAC/RAH; el resto ve solo sus unidades. */
  @Get('resumen')
  resumen(@Req() req: { user: { rfc: string; roles: string[] } }) {
    return this.panel.resumen(req.user);
  }

  @Get('historico')
  @Roles('RAH', 'RAC')
  historico() {
    return this.panel.historico();
  }

  @Get('catalogos')
  @Roles('ADMIM')
  catalogos() {
    return this.panel.catalogos();
  }

  @Get('series')
  @Roles('ADMIM')
  series() {
    return this.panel.series();
  }

  @Get('sistema')
  @Roles('ADMIM')
  sistema() {
    return this.panel.sistema();
  }
}
