import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
  HttpCode,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Public } from '../auth/public.decorator';
import { ApiExternaService } from './api-externa.service';
import {
  ExternoAuthService,
  type SolicitudToken,
} from './externo-auth.service';
import { ExternoGuard } from './externo.guard';

// @Public() solo omite la sesión del sistema; los datos exigen el token propio de esta API.
@Public()
@Controller('externo')
export class ApiExternaController {
  constructor(
    private readonly service: ApiExternaService,
    private readonly auth: ExternoAuthService,
  ) {}

  // POST /api/externo/oauth/token — OAuth 2.0, client credentials (RFC 6749, sección 4.4)
  @Post('oauth/token')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  token(
    @Body() body?: SolicitudToken,
    @Headers('authorization') autorizacion?: string,
  ) {
    return this.auth.emitirToken(body ?? {}, autorizacion);
  }

  // GET /api/externo/osfem
  @UseGuards(ExternoGuard)
  @Get('osfem')
  getOsfem() {
    return this.service.getOsfem();
  }
}
