import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { TDependencia } from '../models/t-dependencia.model';
import { TDireccion } from '../models/t-direccion.model';
import { TDepartamento } from '../models/t-departamento.model';
import { SUsuario } from '../models/s-usuario.model';
import { SubfondoModel } from '../models/subfondo.model';
import { SeccionModel } from '../models/seccion.model';
import { SeccionDirModel } from '../models/seccion-dir.model';
import { SerieModel } from '../models/serie.model';
import { SubSerieModel } from '../models/sub-serie.model';
import { ExpedienteSerieSubseModel } from '../models/expediente-serie-subse.model';
import { ResponsableArchivoModel } from '../models/responsable-archivo.model';
import { SolicitudTransferenciaModel } from '../models/solicitud-transferencia.model';
import { SolicitudConsultaModel } from '../models/solicitud-consulta.model';
import { RolesGuard } from '../auth/roles.guard';
import { EstructuraController } from './estructura.controller';
import { EstructuraService } from './estructura.service';

@Module({
  imports: [
    SequelizeModule.forFeature([
      SubfondoModel,
      SeccionModel,
      SeccionDirModel,
      SerieModel,
      SubSerieModel,
      ExpedienteSerieSubseModel,
      ResponsableArchivoModel,
      SolicitudTransferenciaModel,
      SolicitudConsultaModel,
    ]),
    SequelizeModule.forFeature([TDependencia, TDireccion, TDepartamento, SUsuario], 'saf'),
  ],
  controllers: [EstructuraController],
  providers: [EstructuraService, RolesGuard],
})
export class EstructuraModule {}
