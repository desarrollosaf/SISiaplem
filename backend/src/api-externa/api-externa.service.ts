import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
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

const DEPENDENCIA_OSFEM = 3;
const ACTIVO = 1;

type ConCodigo = { codigo: string | null };
type ConPlazos = {
  anio_tramite: number | null;
  anios_consentracion: number | null;
  total_anios: number | null;
  id_destino: number | null;
  id_tecnica: number | null;
};

// 1S.2 va antes que 1S.10
const porCodigo = (a: ConCodigo, b: ConCodigo) =>
  (a.codigo ?? '').localeCompare(b.codigo ?? '', 'es', { numeric: true });

const limpio = (texto: string | null | undefined) => texto?.trim() ?? null;

function agrupar<T>(
  filas: T[],
  clave: (fila: T) => number | null,
): Map<number, T[]> {
  const grupos = new Map<number, T[]>();
  for (const fila of filas) {
    const id = clave(fila);
    if (id == null) continue;
    const grupo = grupos.get(id);
    if (grupo) grupo.push(fila);
    else grupos.set(id, [fila]);
  }
  return grupos;
}

/** Nombres sin repetir y en orden, a partir de los ids de un catálogo. */
function nombres(
  ids: (number | null)[],
  catalogo: Map<number, string | null>,
): string[] {
  const encontrados = ids.map((id) => (id == null ? null : catalogo.get(id)));
  return [...new Set(encontrados.filter((n): n is string => !!n))].sort(
    (a, b) => a.localeCompare(b, 'es'),
  );
}

@Injectable()
export class ApiExternaService {
  constructor(
    @InjectModel(SubfondoModel)
    private readonly subfondoModel: typeof SubfondoModel,
    @InjectModel(SeccionModel)
    private readonly seccionModel: typeof SeccionModel,
    @InjectModel(SeccionDirModel)
    private readonly seccionDirModel: typeof SeccionDirModel,
    @InjectModel(TipoSeccionModel)
    private readonly tipoSeccionModel: typeof TipoSeccionModel,
    @InjectModel(SerieModel) private readonly serieModel: typeof SerieModel,
    @InjectModel(SubSerieModel)
    private readonly subSerieModel: typeof SubSerieModel,
    @InjectModel(SubsubSerieModel)
    private readonly subsubSerieModel: typeof SubsubSerieModel,
    @InjectModel(DestinoFinalModel)
    private readonly destinoModel: typeof DestinoFinalModel,
    @InjectModel(TecnicaSeleccionModel)
    private readonly tecnicaModel: typeof TecnicaSeleccionModel,
    @InjectModel(ValorDocumentalsModel)
    private readonly valorModel: typeof ValorDocumentalsModel,
    @InjectModel(ValorDocumentalSerieSubserieModel)
    private readonly valorSerieModel: typeof ValorDocumentalSerieSubserieModel,
    @InjectModel(TipoDocModel)
    private readonly tipoDocModel: typeof TipoDocModel,
    @InjectModel(TipoDocSerieModel)
    private readonly tipoDocSerieModel: typeof TipoDocSerieModel,
    @InjectModel(TDependencia, 'saf')
    private readonly dependenciaModel: typeof TDependencia,
    @InjectModel(TDepartamento, 'saf')
    private readonly departamentoModel: typeof TDepartamento,
  ) {}

  /** Cuadro de clasificación y CADIDO del OSFEM. Solo incluye registros activos. */
  async getOsfem() {
    const subfondo = await this.subfondoModel.findOne({
      where: { id_Dependencia: DEPENDENCIA_OSFEM },
      raw: true,
    });
    if (!subfondo)
      throw new NotFoundException('El subfondo del OSFEM no está registrado.');

    const secciones = await this.seccionModel.findAll({
      where: { id_subfondo: subfondo.id, status: ACTIVO },
      raw: true,
    });
    const series = await this.serieModel.findAll({
      where: { idSeccion: secciones.map((s) => s.id), status: ACTIVO },
      raw: true,
    });
    const subseries = await this.subSerieModel.findAll({
      where: { idSerie: series.map((s) => s.id), status: ACTIVO },
      raw: true,
    });
    const subsubseries = await this.subsubSerieModel.findAll({
      where: { idSubserie: subseries.map((s) => s.id), status: ACTIVO },
      raw: true,
    });

    const idsSerie = series.map((s) => s.id);
    const idsSubserie = subseries.map((s) => s.id);
    const [
      dependencia,
      tiposSeccion,
      unidadesSeccion,
      destinos,
      tecnicas,
      valores,
      tiposDoc,
      valoresSerie,
      valoresSubserie,
      docsSerie,
      docsSubserie,
      docsSubsubserie,
    ] = await Promise.all([
      this.dependenciaModel.findByPk(DEPENDENCIA_OSFEM, {
        attributes: ['nombre_completo'],
        raw: true,
      }),
      this.tipoSeccionModel.findAll({ raw: true }),
      this.seccionDirModel.findAll({
        where: { id_seccion: secciones.map((s) => s.id) },
        raw: true,
      }),
      this.destinoModel.findAll({ raw: true }),
      this.tecnicaModel.findAll({ raw: true }),
      this.valorModel.findAll({ raw: true }),
      this.tipoDocModel.findAll({ where: { status: ACTIVO }, raw: true }),
      this.valorSerieModel.findAll({
        where: { id_serie: idsSerie },
        raw: true,
      }),
      this.valorSerieModel.findAll({
        where: { id_subserie: idsSubserie },
        raw: true,
      }),
      this.tipoDocSerieModel.findAll({
        where: { id_serie: idsSerie },
        raw: true,
      }),
      this.tipoDocSerieModel.findAll({
        where: { id_subserie: idsSubserie },
        raw: true,
      }),
      this.tipoDocSerieModel.findAll({
        where: { id_subsubserie: subsubseries.map((s) => s.id) },
        raw: true,
      }),
    ]);

    const idsUnidad = [
      ...unidadesSeccion.map((u) => u.id_Departamento),
      ...series.map((s) => s.departamento_id),
      ...subseries.map((s) => s.id_Departamento),
    ].filter((id): id is number => !!id);
    const unidades = await this.departamentoModel.findAll({
      where: { id_Departamento: [...new Set(idsUnidad)] },
      attributes: ['id_Departamento', 'nombre_completo'],
      raw: true,
    });

    const nombreUnidad = new Map(
      unidades.map((u) => [u.id_Departamento, limpio(u.nombre_completo)]),
    );
    const nombreTipoSeccion = new Map(
      tiposSeccion.map((t) => [t.id, limpio(t.valor)]),
    );
    const nombreDestino = new Map(destinos.map((d) => [d.id, limpio(d.valor)]));
    const nombreTecnica = new Map(tecnicas.map((t) => [t.id, limpio(t.valor)]));
    const nombreValor = new Map(valores.map((v) => [v.id, limpio(v.valor)]));
    const nombreTipoDoc = new Map(
      tiposDoc.map((t) => [t.id, limpio(t.tipo_doc)]),
    );

    const unidadesDeSeccion = agrupar(unidadesSeccion, (u) => u.id_seccion);
    const seriesDeSeccion = agrupar(series, (s) => s.idSeccion);
    const subseriesDeSerie = agrupar(subseries, (s) => s.idSerie);
    const subsubseriesDeSubserie = agrupar(subsubseries, (s) => s.idSubserie);
    const valoresDeSerie = agrupar(valoresSerie, (v) => v.id_serie);
    const valoresDeSubserie = agrupar(valoresSubserie, (v) => v.id_subserie);
    const docsDeSerie = agrupar(docsSerie, (t) => t.id_serie);
    const docsDeSubserie = agrupar(docsSubserie, (t) => t.id_subserie);
    const docsDeSubsubserie = agrupar(docsSubsubserie, (t) => t.id_subsubserie);

    const unidad = (id: number | null) =>
      id ? (nombreUnidad.get(id) ?? null) : null;
    const disposicion = (fila: ConPlazos) => ({
      plazos_conservacion: {
        anios_tramite: fila.anio_tramite,
        anios_concentracion: fila.anios_consentracion,
        anios_total: fila.total_anios,
      },
      destino_final:
        fila.id_destino == null
          ? null
          : (nombreDestino.get(fila.id_destino) ?? null),
      tecnica_seleccion:
        fila.id_tecnica == null
          ? null
          : (nombreTecnica.get(fila.id_tecnica) ?? null),
    });
    const listaValores = (filas: ValorDocumentalSerieSubserieModel[] = []) =>
      nombres(
        filas.map((v) => v.id_valor),
        nombreValor,
      );
    const listaDocs = (filas: TipoDocSerieModel[] = []) =>
      nombres(
        filas.map((t) => t.id_tipo_doc),
        nombreTipoDoc,
      );

    return {
      subfondo: {
        id: subfondo.id,
        codigo: limpio(subfondo.codigo),
        nombre:
          limpio(dependencia?.nombre_completo) ?? limpio(subfondo.subfondo),
      },
      totales: {
        secciones: secciones.length,
        series: series.length,
        subseries: subseries.length,
        subsubseries: subsubseries.length,
      },
      secciones: secciones.sort(porCodigo).map((seccion) => ({
        id: seccion.id,
        codigo: limpio(seccion.codigo),
        nombre: limpio(seccion.seccion),
        tipo: nombreTipoSeccion.get(seccion.id_tipo_seccion) ?? null,
        unidades_administrativas: nombres(
          (unidadesDeSeccion.get(seccion.id) ?? []).map(
            (u) => u.id_Departamento,
          ),
          nombreUnidad,
        ),
        series: (seriesDeSeccion.get(seccion.id) ?? [])
          .sort(porCodigo)
          .map((serie) => ({
            id: serie.id,
            codigo: limpio(serie.codigo),
            nombre: limpio(serie.serie),
            unidad_administrativa: unidad(serie.departamento_id),
            ...disposicion(serie),
            valores_documentales: listaValores(valoresDeSerie.get(serie.id)),
            tipos_documentales: listaDocs(docsDeSerie.get(serie.id)),
            subseries: (subseriesDeSerie.get(serie.id) ?? [])
              .sort(porCodigo)
              .map((subserie) => ({
                id: subserie.id,
                codigo: limpio(subserie.codigo),
                nombre: limpio(subserie.subserie),
                unidad_administrativa: unidad(subserie.id_Departamento),
                ...disposicion(subserie),
                valores_documentales: listaValores(
                  valoresDeSubserie.get(subserie.id),
                ),
                tipos_documentales: listaDocs(docsDeSubserie.get(subserie.id)),
                // El sistema no registra valores documentales en este nivel.
                subsubseries: (subsubseriesDeSubserie.get(subserie.id) ?? [])
                  .sort(porCodigo)
                  .map((subsub) => ({
                    id: subsub.id,
                    codigo: limpio(subsub.codigo),
                    nombre: limpio(subsub.subsubserie),
                    ...disposicion(subsub),
                    tipos_documentales: listaDocs(
                      docsDeSubsubserie.get(subsub.id),
                    ),
                  })),
              })),
          })),
      })),
    };
  }
}
