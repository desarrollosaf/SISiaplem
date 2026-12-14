import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/sequelize';
import { QueryTypes } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';

/**
 * Consultas de solo lectura que alimentan el tablero, los reportes, el Archivo Histórico,
 * los catálogos y el estado del sistema. No escribe en ninguna tabla.
 */

type Fila = Record<string, any>;

/** Etapa del ciclo de vida de un expediente (mismo criterio que Transferencias/Concentración). */
export type Etapa = 'abierto' | 'cerrado' | 'transferencia' | 'concentracion';

const DESTINO_CONSERVACION = 2;

interface ExpedienteBase {
  id: number;
  nombre: string;
  anio: string;
  fechaCierre: string | null;
  etapa: Etapa;
  idSerie: number | null;
  idSubserie: number | null;
  clasificacion: string | null;
  codigo: string;
  serie: string;
  departamentoId: number | null;
  idDestino: number | null;
  idTecnica: number | null;
  anioTramite: number | null;
  aniosConcentracion: number | null;
}

@Injectable()
export class PanelService {
  constructor(
    @InjectConnection() private readonly db: Sequelize,
    @InjectConnection('saf') private readonly saf: Sequelize,
  ) {}

  private q(sql: string, replacements: Fila = {}): Promise<Fila[]> {
    return this.db.query(sql, { type: QueryTypes.SELECT, replacements });
  }

  private qSaf(sql: string, replacements: Fila = {}): Promise<Fila[]> {
    return this.saf.query(sql, { type: QueryTypes.SELECT, replacements });
  }

  /** «código · nombre», sin repetir cuando ambos dicen lo mismo. */
  private etiqueta(codigo: unknown, nombre: unknown): string {
    const partes = [codigo, nombre].map((x) => String(x ?? '').trim()).filter(Boolean);
    return [...new Set(partes)].join(' · ');
  }

  private soloFecha(v: unknown): string | null {
    if (!v) return null;
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    return String(v).slice(0, 10);
  }

  private async expedientes(): Promise<ExpedienteBase[]> {
    const filas = await this.q(`
      SELECT e.id, e.nombre_ex, e.anio, e.fecha_cierre_exp, e.status, e.id_serie, e.id_subserie,
             e.id_solicitud_transferencia, t.tipo AS clasificacion,
             s.codigo AS s_codigo, s.serie AS s_nombre, s.departamento_id AS s_depto,
             s.id_destino AS s_destino, s.id_tecnica AS s_tecnica,
             s.anio_tramite AS s_tramite, s.anios_consentracion AS s_conc,
             ss.codigo AS ss_codigo, ss.subserie AS ss_nombre, ss.id_Departamento AS ss_depto,
             ss.id_destino AS ss_destino, ss.id_tecnica AS ss_tecnica,
             ss.anio_tramite AS ss_tramite, ss.anios_consentracion AS ss_conc
      FROM expediente_serie_subses e
      LEFT JOIN series s ON s.id = e.id_serie
      LEFT JOIN sub_series ss ON ss.id = e.id_subserie
      LEFT JOIN tipo_expediente_tratamientos t ON t.id = e.id_tipo_expediente
      ORDER BY e.id DESC`);

    return filas.map((f) => {
      const deSub = f.id_subserie != null;
      let etapa: Etapa;
      if (f.id_solicitud_transferencia != null) etapa = Number(f.status) ? 'transferencia' : 'concentracion';
      else etapa = f.fecha_cierre_exp ? 'cerrado' : 'abierto';
      return {
        id: f.id,
        nombre: f.nombre_ex,
        anio: String(f.anio ?? ''),
        fechaCierre: this.soloFecha(f.fecha_cierre_exp),
        etapa,
        idSerie: f.id_serie,
        idSubserie: f.id_subserie,
        clasificacion: f.clasificacion ?? null,
        codigo: (deSub ? f.ss_codigo : f.s_codigo) ?? '',
        serie: (deSub ? f.ss_nombre : f.s_nombre) ?? '',
        departamentoId: (deSub ? f.ss_depto : f.s_depto) ?? null,
        idDestino: (deSub ? f.ss_destino : f.s_destino) ?? null,
        idTecnica: (deSub ? f.ss_tecnica : f.s_tecnica) ?? null,
        anioTramite: (deSub ? f.ss_tramite : f.s_tramite) ?? null,
        aniosConcentracion: (deSub ? f.ss_conc : f.s_conc) ?? null,
      };
    });
  }

  private async departamentos() {
    const [deptos, deps] = await Promise.all([
      this.qSaf('SELECT id_Departamento, Nombre, nombre_completo, id_Dependencia FROM t_departamento'),
      this.qSaf('SELECT id_Dependencia, nombre_completo FROM t_dependencia'),
    ]);
    const dependencia = new Map<number, string>(deps.map((d) => [d.id_Dependencia, d.nombre_completo]));
    const mapa = new Map<number, { nombre: string; dependenciaId: number | null; dependencia: string }>();
    for (const d of deptos) {
      mapa.set(d.id_Departamento, {
        nombre: d.nombre_completo || d.Nombre || '',
        dependenciaId: d.id_Dependencia ?? null,
        dependencia: dependencia.get(d.id_Dependencia) ?? '',
      });
    }
    return mapa;
  }

  private async deptosDe(rfc: string): Promise<number[]> {
    const filas = await this.q(
      'SELECT DISTINCT id_Departamento FROM responsables_archivos WHERE rfc_responsable = :rfc AND status = 1',
      { rfc },
    );
    return filas.map((f) => f.id_Departamento);
  }

  /* ───────────── Resumen (tablero y reportes) ───────────── */

  async resumen(usuario: { rfc: string; roles: string[] }) {
    const roles = usuario.roles ?? [];
    const global = ['ADMIM', 'RAC', 'RAH'].some((r) => roles.includes(r));
    const misDeptos = global ? [] : await this.deptosDe(usuario.rfc);
    const enAlcance = (id: number | null) => global || (id != null && misDeptos.includes(id));

    const [todos, deptos] = await Promise.all([this.expedientes(), this.departamentos()]);
    const exps = todos.filter((e) => enAlcance(e.departamentoId));

    const cuenta = (et: Etapa) => exps.filter((e) => e.etapa === et).length;
    const expedientes = {
      total: exps.length,
      abiertos: cuenta('abierto'),
      cerrados: cuenta('cerrado'),
      enTransferencia: cuenta('transferencia'),
      enConcentracion: cuenta('concentracion'),
      valorHistorico: exps.filter((e) => e.idDestino === DESTINO_CONSERVACION).length,
    };

    const agrupar = <T>(clave: (e: ExpedienteBase) => string, crear: (k: string) => T, sumar: (t: T, e: ExpedienteBase) => void) => {
      const m = new Map<string, T>();
      for (const e of exps) {
        const k = clave(e);
        if (!m.has(k)) m.set(k, crear(k));
        sumar(m.get(k)!, e);
      }
      return [...m.values()];
    };

    const porAnio = agrupar(
      (e) => e.anio || 's/a',
      (k) => ({ anio: k, abiertos: 0, cerrados: 0 }),
      (t, e) => (e.etapa === 'abierto' ? t.abiertos++ : t.cerrados++),
    ).sort((a, b) => a.anio.localeCompare(b.anio));

    const porClasificacion = agrupar(
      (e) => e.clasificacion ?? 'Sin clasificar',
      (k) => ({ tipo: k, total: 0 }),
      (t) => t.total++,
    ).sort((a, b) => b.total - a.total);

    const porDependencia = agrupar(
      (e) => (e.departamentoId != null ? deptos.get(e.departamentoId)?.dependencia : '') || 'Sin dependencia',
      (k) => ({ nombre: k, total: 0 }),
      (t) => t.total++,
    ).sort((a, b) => b.total - a.total);

    const porUnidad = agrupar(
      (e) => (e.departamentoId != null ? deptos.get(e.departamentoId)?.nombre : '') || 'Sin unidad asignada',
      (k) => ({ nombre: k, total: 0, abiertos: 0 }),
      (t, e) => { t.total++; if (e.etapa === 'abierto') t.abiertos++; },
    ).sort((a, b) => b.total - a.total).slice(0, 10);

    const topSeries = agrupar(
      (e) => `${e.codigo}|${e.serie}`,
      (k) => ({ codigo: k.split('|')[0], nombre: k.split('|').slice(1).join('|'), total: 0 }),
      (t) => t.total++,
    ).sort((a, b) => b.total - a.total).slice(0, 8);

    const rep = { rfc: usuario.rfc };
    const idsExp = new Set(exps.map((e) => e.id));

    const [transf, cons, tickets, cuadro, destinos] = await Promise.all([
      // Una solicitud entra en el alcance del usuario si contiene algún expediente de sus unidades.
      this.q(`SELECT t.id, t.estado, e.id AS exp FROM solicitudes_transferencia t
              LEFT JOIN expediente_serie_subses e ON e.id_solicitud_transferencia = t.id`),
      this.q(`SELECT c.id, c.estado, c.fecha_limite, x.id_expediente AS exp FROM solicitudes_consulta c
              LEFT JOIN solicitud_consulta_expedientes x ON x.id_solicitud_consulta = c.id`),
      this.q(`SELECT estado, COUNT(*) n FROM tickets ${global ? '' : 'WHERE rfc_solicitante = :rfc'} GROUP BY estado`, rep),
      this.q(`SELECT (SELECT COUNT(*) FROM subfondo) subfondos, (SELECT COUNT(*) FROM secciones) secciones,
                     (SELECT COUNT(*) FROM series) series, (SELECT COUNT(*) FROM sub_series) subseries,
                     (SELECT COUNT(*) FROM tipo_docs WHERE status = 1) tiposDocumentales`),
      this.q(`SELECT id_destino, COUNT(*) n FROM (SELECT id_destino FROM series UNION ALL SELECT id_destino FROM sub_series) x GROUP BY id_destino`),
    ]);

    const transferencias = { pendiente: 0, autorizada: 0, rechazada: 0, recibida: 0 } as Record<string, number>;
    const unicas = (filas: Fila[]) => {
      const m = new Map<number, Fila>();
      for (const f of filas) if ((global || idsExp.has(f.exp)) && !m.has(f.id)) m.set(f.id, f);
      return [...m.values()];
    };
    for (const t of unicas(transf)) transferencias[t.estado] = (transferencias[t.estado] ?? 0) + 1;

    const hoy = new Date().toISOString().slice(0, 10);
    const en7 = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    const consultas = { pendientes: 0, vigentes: 0, porVencer: 0, vencidas: 0, rechazadas: 0 };
    for (const c of unicas(cons)) {
      const limite = this.soloFecha(c.fecha_limite);
      if (c.estado === 'pendiente') consultas.pendientes++;
      else if (c.estado === 'rechazada') consultas.rechazadas++;
      else if (limite && limite >= hoy) {
        consultas.vigentes++;
        if (limite <= en7) consultas.porVencer++;
      } else consultas.vencidas++;
    }

    const asesorias = tickets.map((t) => ({ estado: String(t.estado), total: Number(t.n) }));
    const destino = { conservacion: 0, eliminacion: 0, sinDefinir: 0 };
    for (const d of destinos) {
      if (d.id_destino === DESTINO_CONSERVACION) destino.conservacion += Number(d.n);
      else if (d.id_destino === 1) destino.eliminacion += Number(d.n);
      else destino.sinDefinir += Number(d.n);
    }

    return {
      alcance: global ? 'global' : 'departamentos',
      unidades: global ? null : misDeptos.length,
      generado: new Date().toISOString(),
      expedientes,
      porAnio,
      porClasificacion,
      porDependencia,
      porUnidad,
      topSeries,
      transferencias,
      consultas,
      asesorias,
      cuadro: Object.fromEntries(Object.entries(cuadro[0] ?? {}).map(([k, v]) => [k, Number(v)])),
      destino,
    };
  }

  /* ───────────── Archivo Histórico (series con destino final «Conservación») ───────────── */

  async historico() {
    const [seriesF, subseriesF, tecnicas, todos, deptos, docs] = await Promise.all([
      this.q(`SELECT s.id, s.codigo, s.serie AS nombre, s.departamento_id AS depto, s.id_tecnica, s.anio_tramite,
                     s.anios_consentracion, s.status, sec.codigo AS sec_codigo, sec.seccion, sf.codigo AS sf_codigo, sf.subfondo
              FROM series s LEFT JOIN secciones sec ON sec.id = s.idSeccion LEFT JOIN subfondo sf ON sf.id = sec.id_subfondo
              WHERE s.id_destino = ${DESTINO_CONSERVACION}`),
      this.q(`SELECT ss.id, ss.codigo, ss.subserie AS nombre, COALESCE(ss.id_Departamento, s.departamento_id) AS depto, ss.id_tecnica, ss.anio_tramite,
                     ss.anios_consentracion, ss.status, sec.codigo AS sec_codigo, sec.seccion, sf.codigo AS sf_codigo, sf.subfondo
              FROM sub_series ss LEFT JOIN series s ON s.id = ss.idSerie
              LEFT JOIN secciones sec ON sec.id = s.idSeccion LEFT JOIN subfondo sf ON sf.id = sec.id_subfondo
              WHERE ss.id_destino = ${DESTINO_CONSERVACION}`),
      this.q('SELECT id, valor FROM tecnicas_seleccions'),
      this.expedientes(),
      this.departamentos(),
      this.q(`SELECT expediente_id, SUM(total) total, SUM(con_archivo) con_archivo FROM (
                SELECT expediente_id, COUNT(*) total, SUM(path IS NOT NULL AND path <> '') con_archivo
                  FROM registro_fisicos WHERE status = 1 AND expediente_id IS NOT NULL GROUP BY expediente_id
                UNION ALL
                SELECT expediente_id, COUNT(*), SUM(path IS NOT NULL AND path <> '')
                  FROM registro WHERE status = 1 AND expediente_id IS NOT NULL GROUP BY expediente_id
                UNION ALL
                SELECT expediente_id, COUNT(*), SUM(path_doc IS NOT NULL AND path_doc <> '')
                  FROM registro_docs WHERE status = 1 AND expediente_id IS NOT NULL GROUP BY expediente_id
              ) d GROUP BY expediente_id`),
    ]);

    const tecnica = new Map<number, string>(tecnicas.map((t) => [t.id, t.valor]));
    const docsDe = new Map<number, { total: number; conArchivo: number }>(
      docs.map((d) => [d.expediente_id, { total: Number(d.total), conArchivo: Number(d.con_archivo) }]),
    );

    const exps = todos
      .filter((e) => e.idDestino === DESTINO_CONSERVACION)
      .map((e) => {
        const d = e.departamentoId != null ? deptos.get(e.departamentoId) : undefined;
        const doc = docsDe.get(e.id) ?? { total: 0, conArchivo: 0 };
        // Ingreso estimado al Histórico: cierre + vigencia en trámite + vigencia en concentración.
        let ingreso: string | null = null;
        if (e.fechaCierre && e.anioTramite != null && e.aniosConcentracion != null) {
          const f = new Date(`${e.fechaCierre}T00:00:00Z`);
          f.setUTCFullYear(f.getUTCFullYear() + e.anioTramite + e.aniosConcentracion);
          ingreso = f.toISOString().slice(0, 10);
        }
        return {
          id: e.id,
          nombre: e.nombre,
          anio: e.anio,
          codigo: e.codigo,
          serie: e.serie,
          clave: `${e.idSubserie != null ? 'ss' : 's'}${e.idSubserie ?? e.idSerie}`,
          clasificacion: e.clasificacion,
          etapa: e.etapa,
          fechaCierre: e.fechaCierre,
          ingresoEstimado: ingreso,
          tecnica: e.idTecnica != null ? (tecnica.get(e.idTecnica) ?? null) : null,
          unidad: d?.nombre ?? '',
          dependencia: d?.dependencia ?? '',
          documentos: doc.total,
          digitalizados: doc.conArchivo,
        };
      });

    const porClave = new Map<string, number>();
    for (const e of exps) porClave.set(e.clave, (porClave.get(e.clave) ?? 0) + 1);

    const nodo = (f: Fila, tipo: 'serie' | 'subserie') => {
      const clave = `${tipo === 'serie' ? 's' : 'ss'}${f.id}`;
      return {
        clave,
        tipo,
        codigo: f.codigo ?? '',
        nombre: f.nombre ?? '',
        activa: Number(f.status) === 1,
        tecnica: f.id_tecnica != null ? (tecnica.get(f.id_tecnica) ?? null) : null,
        anioTramite: f.anio_tramite,
        aniosConcentracion: f.anios_consentracion,
        unidad: f.depto != null ? (deptos.get(f.depto)?.nombre ?? '') : '',
        expedientes: porClave.get(clave) ?? 0,
        subfondo: this.etiqueta(f.sf_codigo, f.subfondo) || 'Sin subfondo',
        seccion: this.etiqueta(f.sec_codigo, f.seccion) || 'Sin sección',
      };
    };
    const series = [...seriesF.map((f) => nodo(f, 'serie')), ...subseriesF.map((f) => nodo(f, 'subserie'))].sort((a, b) =>
      a.codigo.localeCompare(b.codigo, 'es', { numeric: true }),
    );

    return {
      resumen: {
        series: seriesF.length,
        subseries: subseriesF.length,
        expedientes: exps.length,
        enTramite: exps.filter((e) => e.etapa === 'abierto' || e.etapa === 'cerrado').length,
        enConcentracion: exps.filter((e) => e.etapa === 'concentracion' || e.etapa === 'transferencia').length,
        documentos: exps.reduce((a, e) => a + e.documentos, 0),
        digitalizados: exps.reduce((a, e) => a + e.digitalizados, 0),
      },
      series,
      expedientes: exps,
    };
  }

  /* ───────────── Catálogos ───────────── */

  async catalogos() {
    const [destinos, tecnicas, valores, tiposExpediente, tiposSeccion, plazos, tiposUsuario, tiposDoc] = await Promise.all([
      this.q(`SELECT d.id, d.valor AS nombre, d.status,
                     (SELECT COUNT(*) FROM series s WHERE s.id_destino = d.id) + (SELECT COUNT(*) FROM sub_series x WHERE x.id_destino = d.id) AS usos
              FROM destino_finals d ORDER BY d.id`),
      this.q(`SELECT t.id, t.valor AS nombre, t.status,
                     (SELECT COUNT(*) FROM series s WHERE s.id_tecnica = t.id) + (SELECT COUNT(*) FROM sub_series x WHERE x.id_tecnica = t.id) AS usos
              FROM tecnicas_seleccions t ORDER BY t.id`),
      this.q(`SELECT v.id, v.valor AS nombre, v.status,
                     (SELECT COUNT(*) FROM valor_documental_serie_subserie r WHERE r.id_valor = v.id) AS usos
              FROM valor_documentals v ORDER BY v.id`),
      this.q(`SELECT t.id, t.tipo AS nombre, t.status,
                     (SELECT COUNT(*) FROM expediente_serie_subses e WHERE e.id_tipo_expediente = t.id) AS usos
              FROM tipo_expediente_tratamientos t ORDER BY t.id`),
      this.q(`SELECT t.id, t.valor AS nombre, t.status,
                     (SELECT COUNT(*) FROM secciones s WHERE s.id_tipo_seccion = t.id) AS usos
              FROM tipo_seccions t ORDER BY t.id`),
      this.q('SELECT id, valor AS nombre, status, NULL AS usos FROM plazos_consentracions ORDER BY id'),
      this.q(`SELECT t.id, t.tipo AS nombre, 1 AS status,
                     (SELECT COUNT(*) FROM responsables_archivos r WHERE r.tipo_id = t.id) AS usos
              FROM tipos_usuarios t ORDER BY t.id`).catch(() =>
        this.q('SELECT id, tipo AS nombre, 1 AS status, NULL AS usos FROM tipos_usuarios ORDER BY id'),
      ),
      this.q(`SELECT t.id, t.tipo_doc AS nombre, t.status, t.duracion,
                     (SELECT COUNT(*) FROM tipo_doc_serie r WHERE r.id_tipo_doc = t.id) AS usos
              FROM tipo_docs t ORDER BY t.tipo_doc`),
    ]);

    const limpia = (filas: Fila[]) =>
      filas.map((f) => ({
        id: f.id,
        nombre: f.nombre ?? '',
        activo: f.status == null ? false : Number(f.status) === 1,
        usos: f.usos == null ? null : Number(f.usos),
        ...(f.duracion !== undefined ? { duracion: f.duracion } : {}),
      }));

    return [
      { clave: 'tiposDoc', titulo: 'Tipos documentales', icono: 'bi-file-earmark-text', uso: 'series y subseries que lo usan', descripcion: 'Tipos de documento que pueden integrarse a un expediente según su serie.', elementos: limpia(tiposDoc) },
      { clave: 'valores', titulo: 'Valores documentales', icono: 'bi-award', uso: 'asignaciones en series', descripcion: 'Valor primario que justifica la conservación del documento durante su vigencia.', elementos: limpia(valores) },
      { clave: 'destinos', titulo: 'Destino final', icono: 'bi-signpost-split', uso: 'series y subseries', descripcion: 'Qué ocurre con el expediente al concluir su vigencia: baja o conservación permanente.', elementos: limpia(destinos) },
      { clave: 'tecnicas', titulo: 'Técnicas de selección', icono: 'bi-funnel', uso: 'series y subseries', descripcion: 'Cómo se eligen los expedientes que se conservan o eliminan.', elementos: limpia(tecnicas) },
      { clave: 'tiposExpediente', titulo: 'Clasificación de la información', icono: 'bi-shield-lock', uso: 'expedientes', descripcion: 'Carácter de la información contenida en el expediente.', elementos: limpia(tiposExpediente) },
      { clave: 'tiposSeccion', titulo: 'Tipos de sección', icono: 'bi-layers', uso: 'secciones', descripcion: 'Naturaleza de las secciones del Cuadro General de Clasificación Archivística.', elementos: limpia(tiposSeccion) },
      { clave: 'plazos', titulo: 'Plazos de conservación', icono: 'bi-hourglass-split', uso: '', descripcion: 'Etapas en las que se cuenta la vigencia documental.', elementos: limpia(plazos) },
      { clave: 'tiposUsuario', titulo: 'Tipos de responsable', icono: 'bi-person-badge', uso: 'responsables registrados', descripcion: 'Figuras del Sistema Institucional de Archivos.', elementos: limpia(tiposUsuario) },
    ];
  }

  /* ───────────── Series documentales (vista global) ───────────── */

  async series() {
    const [seriesF, subseriesF, destinos, tecnicas, valores, deptos, conteo] = await Promise.all([
      this.q(`SELECT s.id, s.codigo, s.serie AS nombre, s.departamento_id AS depto, s.status, s.id_destino, s.id_tecnica,
                     s.anio_tramite, s.anios_consentracion, s.total_anios,
                     sec.id AS sec_id, sec.codigo AS sec_codigo, sec.seccion, sf.id AS sf_id, sf.codigo AS sf_codigo, sf.subfondo
              FROM series s LEFT JOIN secciones sec ON sec.id = s.idSeccion LEFT JOIN subfondo sf ON sf.id = sec.id_subfondo`),
      this.q(`SELECT ss.id, ss.codigo, ss.subserie AS nombre, COALESCE(ss.id_Departamento, s.departamento_id) AS depto, ss.status, ss.id_destino, ss.id_tecnica,
                     ss.anio_tramite, ss.anios_consentracion, ss.total_anios, ss.idSerie,
                     sec.id AS sec_id, sec.codigo AS sec_codigo, sec.seccion, sf.id AS sf_id, sf.codigo AS sf_codigo, sf.subfondo
              FROM sub_series ss LEFT JOIN series s ON s.id = ss.idSerie
              LEFT JOIN secciones sec ON sec.id = s.idSeccion LEFT JOIN subfondo sf ON sf.id = sec.id_subfondo`),
      this.q('SELECT id, valor FROM destino_finals'),
      this.q('SELECT id, valor FROM tecnicas_seleccions'),
      this.q(`SELECT r.id_serie, r.id_subserie, v.valor FROM valor_documental_serie_subserie r
              JOIN valor_documentals v ON v.id = r.id_valor WHERE r.status = 1 OR r.status IS NULL`),
      this.departamentos(),
      this.q(`SELECT id_serie, id_subserie, COUNT(*) n, SUM(fecha_cierre_exp IS NULL) abiertos
              FROM expediente_serie_subses GROUP BY id_serie, id_subserie`),
    ]);

    const destino = new Map<number, string>(destinos.map((d) => [d.id, d.valor]));
    const tecnica = new Map<number, string>(tecnicas.map((d) => [d.id, d.valor]));
    const valoresDe = new Map<string, string[]>();
    for (const v of valores) {
      const k = v.id_subserie != null ? `ss${v.id_subserie}` : `s${v.id_serie}`;
      if (!valoresDe.has(k)) valoresDe.set(k, []);
      if (!valoresDe.get(k)!.includes(v.valor)) valoresDe.get(k)!.push(v.valor);
    }
    const exps = new Map<string, { n: number; abiertos: number }>();
    for (const c of conteo) {
      const k = c.id_subserie != null ? `ss${c.id_subserie}` : `s${c.id_serie}`;
      const a = exps.get(k) ?? { n: 0, abiertos: 0 };
      a.n += Number(c.n);
      a.abiertos += Number(c.abiertos);
      exps.set(k, a);
    }

    const nodo = (f: Fila, tipo: 'serie' | 'subserie') => {
      const clave = `${tipo === 'serie' ? 's' : 'ss'}${f.id}`;
      const d = f.depto != null ? deptos.get(f.depto) : undefined;
      const e = exps.get(clave) ?? { n: 0, abiertos: 0 };
      return {
        clave,
        id: f.id,
        tipo,
        codigo: f.codigo ?? '',
        nombre: f.nombre ?? '',
        activa: Number(f.status) === 1,
        subfondoId: f.sf_id ?? null,
        seccionId: f.sec_id ?? null,
        subfondo: this.etiqueta(f.sf_codigo, f.subfondo),
        seccion: this.etiqueta(f.sec_codigo, f.seccion),
        unidad: d?.nombre ?? '',
        dependencia: d?.dependencia ?? '',
        destino: f.id_destino != null ? (destino.get(f.id_destino) ?? null) : null,
        tecnica: f.id_tecnica != null ? (tecnica.get(f.id_tecnica) ?? null) : null,
        valores: valoresDe.get(clave) ?? [],
        anioTramite: f.anio_tramite,
        aniosConcentracion: f.anios_consentracion,
        totalAnios: f.total_anios,
        expedientes: e.n,
        expedientesAbiertos: e.abiertos,
      };
    };

    return [...seriesF.map((f) => nodo(f, 'serie')), ...subseriesF.map((f) => nodo(f, 'subserie'))].sort((a, b) =>
      a.codigo.localeCompare(b.codigo, 'es', { numeric: true }),
    );
  }

  /* ───────────── Estado del sistema ───────────── */

  async sistema() {
    const prueba = async (con: Sequelize) => {
      const t = Date.now();
      try {
        const r: Fila[] = await con.query('SELECT DATABASE() AS bd, VERSION() AS version', { type: QueryTypes.SELECT });
        return { ok: true, bd: r[0]?.bd ?? '', version: r[0]?.version ?? '', ms: Date.now() - t };
      } catch {
        return { ok: false, bd: '', version: '', ms: Date.now() - t };
      }
    };
    const seguro = (p: Promise<Fila[]>) => p.catch(() => [] as Fila[]);

    const [principal, usuarios, roles, migraciones, conteos, responsables, sinDepto, sinPlazos, sinDestino] = await Promise.all([
      prueba(this.db),
      prueba(this.saf),
      seguro(this.q(`SELECT r.name AS rol, COUNT(m.model_id) AS usuarios FROM roles r
                     LEFT JOIN model_has_roles m ON m.role_id = r.id GROUP BY r.id, r.name ORDER BY r.name`)),
      seguro(this.q('SELECT COUNT(*) n, MAX(executed_at) ultima FROM nest_migrations')),
      seguro(this.q(`SELECT (SELECT COUNT(*) FROM expediente_serie_subses) expedientes,
                            (SELECT COUNT(*) FROM series) series, (SELECT COUNT(*) FROM sub_series) subseries,
                            (SELECT COUNT(*) FROM avisos WHERE activo = 1) avisos,
                            (SELECT COUNT(*) FROM registro_docs) + (SELECT COUNT(*) FROM registro_fisicos) + (SELECT COUNT(*) FROM registro) documentos`)),
      seguro(this.q('SELECT COUNT(*) n, COUNT(DISTINCT id_Departamento) unidades FROM responsables_archivos WHERE status = 1')),
      seguro(this.q('SELECT COUNT(*) n FROM series WHERE (departamento_id IS NULL OR departamento_id = 0) AND status = 1')),
      seguro(this.q('SELECT COUNT(*) n FROM series WHERE status = 1 AND (anio_tramite IS NULL OR anios_consentracion IS NULL)')),
      seguro(this.q('SELECT COUNT(*) n FROM series WHERE status = 1 AND id_destino IS NULL')),
    ]);

    const num = (f: Fila[] | undefined, k = 'n') => Number(f?.[0]?.[k] ?? 0);
    return {
      servidor: {
        node: process.version,
        entorno: process.env.NODE_ENV ?? 'development',
        activoDesde: new Date(Date.now() - process.uptime() * 1000).toISOString(),
        zonaHoraria: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
      conexiones: [
        { nombre: 'Archivo (documentación)', ...principal },
        { nombre: 'Personal y estructura (SAF)', ...usuarios },
      ],
      migraciones: { aplicadas: num(migraciones), ultima: migraciones[0]?.ultima ?? null },
      roles: roles.map((r) => ({ rol: r.rol, usuarios: Number(r.usuarios) })),
      conteos: Object.fromEntries(Object.entries(conteos[0] ?? {}).map(([k, v]) => [k, Number(v)])),
      responsables: { total: num(responsables), unidades: num(responsables, 'unidades') },
      revisiones: [
        { clave: 'sinUnidad', texto: 'Series activas sin unidad administrativa asignada', total: num(sinDepto), ruta: '/admin/series' },
        { clave: 'sinPlazos', texto: 'Series activas sin plazos de conservación', total: num(sinPlazos), ruta: '/admin/series' },
        { clave: 'sinDestino', texto: 'Series activas sin destino final', total: num(sinDestino), ruta: '/admin/series' },
      ],
    };
  }
}
