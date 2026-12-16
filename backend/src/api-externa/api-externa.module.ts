import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { AuthModule } from '../auth/auth.module';
import { DestinoFinalModel } from '../models/destino_final.model';
import { SeccionDirModel } from '../models/seccion-dir.model';
import { SeccionModel } from '../models/seccion.model';
import { SerieModel } from '../models/serie.model';
import { SubSerieModel } from '../models/sub-serie.model';
import { SubfondoModel } from '../models/subfondo.model';
import { SubsubSerieModel } from '../models/subsub-serie.model';
import { TDepartamento } from '../models/t-departamento.model';
import { TDependencia } from '../models/t-dependencia.model';
import { TecnicaSeleccionModel } from '../models/tecnica-seleccion.model';
import { TipoDocSerieModel } from '../models/tipo-doc-serie.model';
import { TipoDocModel } from '../models/tipo-doc.model';
import { TipoSeccionModel } from '../models/tipo-seccion.model';
import { ValorDocumentalSerieSubserieModel } from '../models/valor_documental_serie_subserie.model';
import { ValorDocumentalsModel } from '../models/valor_documentals.model';
import { ApiExternaController } from './api-externa.controller';
import { ApiExternaService } from './api-externa.service';
import { ExternoAuthService } from './externo-auth.service';

@Module({
  imports: [
    AuthModule,
    SequelizeModule.forFeature([
      SubfondoModel,
      SeccionModel,
      SeccionDirModel,
      TipoSeccionModel,
      SerieModel,
      SubSerieModel,
      SubsubSerieModel,
      DestinoFinalModel,
      TecnicaSeleccionModel,
      ValorDocumentalsModel,
      ValorDocumentalSerieSubserieModel,
      TipoDocModel,
      TipoDocSerieModel,
    ]),
    SequelizeModule.forFeature([TDependencia, TDepartamento], 'saf'),
  ],
  controllers: [ApiExternaController],
  providers: [ApiExternaService, ExternoAuthService],
})
export class ApiExternaModule {}
