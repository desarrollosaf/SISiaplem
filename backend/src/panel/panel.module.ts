import { Module } from '@nestjs/common';
import { RolesGuard } from '../auth/roles.guard';
import { PanelController } from './panel.controller';
import { PanelService } from './panel.service';

@Module({
  controllers: [PanelController],
  providers: [PanelService, RolesGuard],
})
export class PanelModule {}
