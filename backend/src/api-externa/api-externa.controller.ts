import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Public } from '../auth/public.decorator';
import { ApiExternaService } from './api-externa.service';
import { ExternoAuthService } from './externo-auth.service';
import { ExternoGuard } from './externo.guard';

// @Public() solo omite la sesión del sistema; los datos exigen el token propio de esta API.
@Public()
@Controller('externo')
export class ApiExternaController {
  constructor(
    private readonly service: ApiExternaService,
    private readonly auth: ExternoAuthService,
  ) {}

  // POST /api/externo/login
  @Post('login')
  @HttpCode(200)
  login(@Body() body?: { usuario?: unknown; password?: unknown }) {
    return this.auth.login(body?.usuario, body?.password);
  }

  // GET /api/externo/osfem
  @UseGuards(ExternoGuard)
  @Get('osfem')
  getOsfem() {
    return this.service.getOsfem();
  }
}
