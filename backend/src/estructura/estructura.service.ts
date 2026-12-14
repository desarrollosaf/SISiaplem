import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, col, fn } from 'sequelize';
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

/** Lo que resguarda una unidad (o la suma de las unidades que dependen de ella). */
export interface Totales {
  series: number;
  subseries: number;
  expedientesAbiertos: number;
  expedientesCerrados: number;
  responsables: number;
  transferencias: number;
  consultas: number;
}

const ceros = (): Totales => ({
  series: 0,
  subseries: 0,
  expedientesAbiertos: 0,
  expedientesCerrados: 0,
  responsables: 0,
  transferencias: 0,
  consultas: 0,
});

function sumar(a: Totales, b: Totales) {
  for (const k of Object.keys(a) as (keyof Totales)[]) a[k] += b[k];
}

@Injectable()
export class EstructuraService {
  constructor(
    @InjectModel(TDependencia, 'saf') private dependencias: typeof TDependencia,
    @InjectModel(TDireccion, 'saf') private direcciones: typeof TDireccion,
    @InjectModel(TDepartamento, 'saf') private departamentos: typeof TDepartamento,
    @InjectModel(SUsuario, 'saf') private usuarios: typeof SUsuario,
    @InjectModel(SubfondoModel) private subfondos: typeof SubfondoModel,
    @InjectModel(SeccionModel) private secciones: typeof SeccionModel,
    @InjectModel(SeccionDirModel) private seccionesDir: typeof SeccionDirModel,
    @InjectModel(SerieModel) private series: typeof SerieModel,
    @InjectModel(SubSerieModel) private subseries: typeof SubSerieModel,
    @InjectModel(ExpedienteSerieSubseModel) private expedientes: typeof ExpedienteSerieSubseModel,
    @InjectModel(ResponsableArchivoModel) private responsables: typeof ResponsableArchivoModel,
    @InjectModel(SolicitudTransferenciaModel) private transferencias: typeof SolicitudTransferenciaModel,
    @InjectModel(SolicitudConsultaModel) private consultas: typeof SolicitudConsultaModel,
  ) {}

  /** Árbol Dependencia → Dirección → Departamento con los totales de archivo de cada nivel. */
  async arbol() {
    const [deps, dirs, deptos, subfondos, porDepto] = await Promise.all([
      this.dependencias.findAll({ raw: true }),
      this.direcciones.findAll({ raw: true }),
      this.departamentos.findAll({
        attributes: ['id_Departamento', 'id_Dependencia', 'id_Direccion', 'Nombre', 'nombre_completo', 'Estado'],
        raw: true,
      }),
      this.subfondos.findAll({ raw: true }),
      this.totalesPorDepartamento(),
    ]);

    const nombre = (n: { nombre_completo?: string | null; Nombre?: string | null }) =>
      (n.nombre_completo || n.Nombre || 'Sin nombre').trim();
    const porNombre = <T extends { nombre: string }>(a: T, b: T) => a.nombre.localeCompare(b.nombre, 'es');

    const nodoDepto = (d: TDepartamento) => ({
      id: d.id_Departamento,
      nombre: nombre(d),
      activo: d.Estado !== 0,
      totales: porDepto.get(d.id_Departamento) ?? ceros(),
    });

    const idsDependencia = new Set(deps.map((d) => d.id_Dependencia));
    const idsDireccion = new Set(dirs.map((d) => d.id_Direccion));

    const dependencias = deps
      .map((dep) => {
        const deptosDep = deptos.filter((d) => d.id_Dependencia === dep.id_Dependencia);
        const direcciones = dirs
          .filter((dir) => dir.id_Dependencia === dep.id_Dependencia)
          .map((dir) => {
            const hijos = deptosDep.filter((d) => d.id_Direccion === dir.id_Direccion).map(nodoDepto).sort(porNombre);
            const totales = ceros();
            hijos.forEach((h) => sumar(totales, h.totales));
            return { id: dir.id_Direccion, nombre: nombre(dir), activo: dir.Estado !== 0, totales, departamentos: hijos };
          })
          .sort(porNombre);

        // Departamentos que cuelgan directo de la dependencia (sin dirección, o con una que no es suya).
        const propias = new Set(direcciones.map((d) => d.id));
        const departamentosDirectos = deptosDep
          .filter((d) => !d.id_Direccion || !propias.has(d.id_Direccion))
          .map(nodoDepto)
          .sort(porNombre);

        const totales = ceros();
        direcciones.forEach((d) => sumar(totales, d.totales));
        departamentosDirectos.forEach((d) => sumar(totales, d.totales));

        return {
          id: dep.id_Dependencia,
          nombre: nombre(dep),
          activo: dep.Estado !== 0,
          orden: dep.orden ?? null,
          subfondos: subfondos
            .filter((s) => s.id_Dependencia === dep.id_Dependencia)
            .map((s) => ({ id: s.id, codigo: s.codigo, nombre: s.subfondo })),
          totales,
          direcciones,
          departamentosDirectos,
        };
      })
      .sort((a, b) => (a.orden ?? 9999) - (b.orden ?? 9999) || porNombre(a, b));

    // Unidades cuyo padre ya no existe en el catálogo: se muestran aparte para que no se pierdan.
    const huerfanos = deptos
      .filter((d) => !idsDependencia.has(d.id_Dependencia))
      .map(nodoDepto)
      .sort(porNombre);
    const direccionesHuerfanas = dirs.filter((d) => !idsDependencia.has(d.id_Dependencia)).length;

    const totales = ceros();
    dependencias.forEach((d) => sumar(totales, d.totales));
    huerfanos.forEach((d) => sumar(totales, d.totales));

    return {
      resumen: {
        dependencias: deps.length,
        direcciones: dirs.length,
        departamentos: deptos.length,
        departamentosConArchivo: deptos.filter((d) => {
          const t = porDepto.get(d.id_Departamento);
          return !!t && Object.values(t).some((v) => v > 0);
        }).length,
        direccionesSinDependencia: direccionesHuerfanas,
        direccionesReferidasInexistentes: deptos.filter((d) => d.id_Direccion && !idsDireccion.has(d.id_Direccion)).length,
        totales,
      },
      dependencias,
      departamentosSinDependencia: huerfanos,
    };
  }

  /** Todo lo que resguarda un departamento: responsables, cuadro de clasificación, expedientes y trámites. */
  async departamento(id: number) {
    const depto = await this.departamentos.findByPk(id, {
      attributes: ['id_Departamento', 'id_Dependencia', 'id_Direccion', 'Nombre', 'nombre_completo', 'Estado'],
      raw: true,
    });
    if (!depto) throw new NotFoundException('El departamento no existe');

    const [dependencia, direccion, responsables, seccionesDir, series, subseries, transferencias, consultas] =
      await Promise.all([
        depto.id_Dependencia ? this.dependencias.findByPk(depto.id_Dependencia, { raw: true }) : null,
        depto.id_Direccion ? this.direcciones.findByPk(depto.id_Direccion, { raw: true }) : null,
        this.responsables.findAll({ where: { id_Departamento: id }, raw: true }),
        this.seccionesDir.findAll({ where: { id_Departamento: id }, raw: true }),
        this.series.findAll({ where: { departamento_id: id }, order: [['codigo', 'ASC']], raw: true }),
        this.subseries.findAll({ where: { id_Departamento: id }, order: [['codigo', 'ASC']], raw: true }),
        this.transferencias.findAll({ where: { id_departamento: id }, order: [['id', 'DESC']], limit: 50, raw: true }),
        this.consultas.findAll({ where: { id_departamento: id }, order: [['id', 'DESC']], limit: 50, raw: true }),
      ]);

    const serieIds = series.map((s) => s.id);
    const subserieIds = subseries.map((s) => s.id);
    const idsSeccion = [...new Set([...seccionesDir.map((s) => s.id_seccion), ...series.map((s) => s.idSeccion)])];
    const rfcs = [...new Set(responsables.map((r) => r.rfc_responsable).filter(Boolean))];

    const [secciones, personas, expedientes, seriesDeSubseries] = await Promise.all([
      idsSeccion.length
        ? this.secciones.findAll({ where: { id: idsSeccion }, order: [['codigo', 'ASC']], raw: true })
        : ([] as SeccionModel[]),
      rfcs.length ? this.usuarios.findAll({ where: { N_Usuario: rfcs }, raw: true }) : ([] as SUsuario[]),
      serieIds.length || subserieIds.length
        ? this.expedientes.findAll({
            where: {
              status: true,
              [Op.or]: [{ id_serie: { [Op.in]: serieIds } }, { id_subserie: { [Op.in]: subserieIds } }],
            },
            order: [['id', 'DESC']],
            raw: true,
          })
        : ([] as ExpedienteSerieSubseModel[]),
      // Subseries del departamento cuya serie pertenece a otro: se necesita el nombre de esa serie.
      this.series.findAll({
        where: { id: [...new Set(subseries.map((s) => s.idSerie))].filter((i) => !serieIds.includes(i)) },
        raw: true,
      }),
    ]);

    const persona = new Map<string, string>(
      personas.map((u) => [u.N_Usuario, `${u.Nombre} ${u.A_Paterno ?? ''} ${u.A_Materno ?? ''}`.trim()]),
    );
    const cuenta = (lista: ExpedienteSerieSubseModel[]) => ({
      abiertos: lista.filter((e) => !e.fecha_cierre_exp).length,
      cerrados: lista.filter((e) => !!e.fecha_cierre_exp).length,
    });
    const nodoSubserie = (s: SubSerieModel) => ({
      id: s.id,
      codigo: s.codigo,
      nombre: s.subserie,
      activa: s.status !== 0,
      expedientes: cuenta(expedientes.filter((e) => e.id_subserie === s.id)),
    });
    const nodoSerie = (s: SerieModel, propia: boolean) => ({
      id: s.id,
      codigo: s.codigo,
      nombre: s.serie,
      activa: s.status !== 0,
      propia,
      idSeccion: s.idSeccion,
      expedientes: propia ? cuenta(expedientes.filter((e) => e.id_serie === s.id && !e.id_subserie)) : { abiertos: 0, cerrados: 0 },
      subseries: subseries.filter((ss) => ss.idSerie === s.id).map(nodoSubserie),
    });

    const nombreSerie = new Map<number, string>([...series, ...seriesDeSubseries].map((s) => [s.id, `${s.codigo} ${s.serie}`]));
    const nombreSubserie = new Map<number, string>(subseries.map((s) => [s.id, `${s.codigo} ${s.subserie}`]));

    return {
      id: depto.id_Departamento,
      nombre: (depto.nombre_completo || depto.Nombre || 'Sin nombre').trim(),
      activo: depto.Estado !== 0,
      dependencia: dependencia ? (dependencia.nombre_completo || dependencia.Nombre) : null,
      direccion: direccion ? (direccion.nombre_completo || direccion.Nombre) : null,
      responsables: responsables.map((r) => ({
        id: r.id,
        rfc: r.rfc_responsable,
        nombre: persona.get(r.rfc_responsable) ?? r.rfc_responsable ?? '—',
        email: r.email,
        tel: r.tel,
        ext: r.ext,
        activo: !!r.status,
      })),
      secciones: secciones.map((s) => ({ id: s.id, codigo: s.codigo, nombre: s.seccion })),
      series: [...series.map((s) => nodoSerie(s, true)), ...seriesDeSubseries.map((s) => nodoSerie(s, false))].sort((a, b) =>
        a.codigo.localeCompare(b.codigo, 'es', { numeric: true }),
      ),
      expedientes: {
        ...cuenta(expedientes),
        // Los más recientes; el total real va en abiertos + cerrados.
        recientes: expedientes.slice(0, 100).map((e) => ({
          id: e.id,
          nombre: e.nombre_ex,
          anio: e.anio,
          cerrado: !!e.fecha_cierre_exp,
          fechaCierre: e.fecha_cierre_exp,
          clasificacion: e.id_subserie ? nombreSubserie.get(e.id_subserie) : e.id_serie ? nombreSerie.get(e.id_serie) : null,
          transferido: e.id_solicitud_transferencia != null,
        })),
      },
      transferencias: transferencias.map((t) => ({
        id: t.id,
        estado: t.estado,
        solicita: t.rfc_solicita,
        fecha: (t as unknown as { created_at: Date }).created_at,
        cajas: t.total_cajas,
        fojas: t.total_fojas,
      })),
      consultas: consultas.map((c) => ({
        id: c.id,
        estado: c.estado,
        solicita: c.rfc_solicita,
        fecha: (c as unknown as { created_at: Date }).created_at,
        fechaLimite: c.fecha_limite,
      })),
    };
  }

  private async totalesPorDepartamento() {
    const mapa = new Map<number, Totales>();
    const de = (id: number | null | undefined) => {
      if (id == null) return null;
      if (!mapa.has(id)) mapa.set(id, ceros());
      return mapa.get(id)!;
    };
    const contar = async (
      modelo: { findAll(o: object): Promise<unknown[]> },
      campo: string,
      clave: keyof Totales,
      where: object = {},
    ) => {
      const filas = (await modelo.findAll({
        attributes: [[col(campo), 'depto'], [fn('COUNT', col('*')), 'n']],
        where,
        group: [campo],
        raw: true,
      })) as { depto: number | null; n: number | string }[];
      for (const f of filas) {
        const t = de(f.depto);
        if (t) t[clave] += Number(f.n);
      }
    };

    const [series, subseries, expedientes] = await Promise.all([
      this.series.findAll({ attributes: ['id', 'departamento_id'], raw: true }),
      this.subseries.findAll({ attributes: ['id', 'id_Departamento'], raw: true }),
      this.expedientes.findAll({
        attributes: ['id_serie', 'id_subserie', [fn('ISNULL', col('fecha_cierre_exp')), 'abierto'], [fn('COUNT', col('*')), 'n']],
        where: { status: true },
        group: ['id_serie', 'id_subserie', 'abierto'],
        raw: true,
      }) as unknown as Promise<{ id_serie: number | null; id_subserie: number | null; abierto: number; n: number | string }[]>,
      contar(this.responsables, 'id_Departamento', 'responsables', { status: true }),
      contar(this.transferencias, 'id_departamento', 'transferencias'),
      contar(this.consultas, 'id_departamento', 'consultas'),
    ]);

    const deptoDeSerie = new Map<number, number | null>(series.map((s) => [s.id, s.departamento_id]));
    const deptoDeSubserie = new Map<number, number | null>(subseries.map((s) => [s.id, s.id_Departamento]));
    for (const s of series) { const t = de(s.departamento_id); if (t) t.series++; }
    for (const s of subseries) { const t = de(s.id_Departamento); if (t) t.subseries++; }

    // Un expediente pertenece al departamento de su subserie y, si no tiene, al de su serie.
    for (const e of expedientes) {
      const depto =
        (e.id_subserie != null ? deptoDeSubserie.get(e.id_subserie) : null) ??
        (e.id_serie != null ? deptoDeSerie.get(e.id_serie) : null);
      const t = de(depto);
      if (!t) continue;
      if (Number(e.abierto)) t.expedientesAbiertos += Number(e.n);
      else t.expedientesCerrados += Number(e.n);
    }
    return mapa;
  }
}
