import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';

const API = `${environment.endpoint}api/panel`;

export type Etapa = 'abierto' | 'cerrado' | 'transferencia' | 'concentracion';

export interface Resumen {
  alcance: 'global' | 'departamentos';
  unidades: number | null;
  generado: string;
  expedientes: { total: number; abiertos: number; cerrados: number; enTransferencia: number; enConcentracion: number; valorHistorico: number };
  porAnio: { anio: string; abiertos: number; cerrados: number }[];
  porClasificacion: { tipo: string; total: number }[];
  porDependencia: { nombre: string; total: number }[];
  porUnidad: { nombre: string; total: number; abiertos: number }[];
  topSeries: { codigo: string; nombre: string; total: number }[];
  transferencias: { pendiente: number; autorizada: number; rechazada: number; recibida: number };
  consultas: { pendientes: number; vigentes: number; porVencer: number; vencidas: number; rechazadas: number };
  asesorias: { estado: string; total: number }[];
  cuadro: { subfondos: number; secciones: number; series: number; subseries: number; tiposDocumentales: number };
  destino: { conservacion: number; eliminacion: number; sinDefinir: number };
}

export interface SerieHistorica {
  clave: string;
  tipo: 'serie' | 'subserie';
  codigo: string;
  nombre: string;
  activa: boolean;
  tecnica: string | null;
  anioTramite: number | null;
  aniosConcentracion: number | null;
  unidad: string;
  expedientes: number;
  subfondo: string;
  seccion: string;
}

export interface ExpedienteHistorico {
  id: number;
  nombre: string;
  anio: string;
  codigo: string;
  serie: string;
  clave: string;
  clasificacion: string | null;
  etapa: Etapa;
  fechaCierre: string | null;
  ingresoEstimado: string | null;
  tecnica: string | null;
  unidad: string;
  dependencia: string;
  documentos: number;
  digitalizados: number;
}

export interface Historico {
  resumen: { series: number; subseries: number; expedientes: number; enTramite: number; enConcentracion: number; documentos: number; digitalizados: number };
  series: SerieHistorica[];
  expedientes: ExpedienteHistorico[];
}

export interface ElementoCatalogo { id: number; nombre: string; activo: boolean; usos: number | null; duracion?: number | null }
export interface Catalogo { clave: string; titulo: string; icono: string; uso: string; descripcion: string; elementos: ElementoCatalogo[] }

export interface SerieGlobal {
  clave: string;
  id: number;
  tipo: 'serie' | 'subserie';
  codigo: string;
  nombre: string;
  activa: boolean;
  subfondoId: number | null;
  seccionId: number | null;
  subfondo: string;
  seccion: string;
  unidad: string;
  dependencia: string;
  destino: string | null;
  tecnica: string | null;
  valores: string[];
  anioTramite: number | null;
  aniosConcentracion: number | null;
  totalAnios: number | null;
  expedientes: number;
  expedientesAbiertos: number;
}

export interface Sistema {
  servidor: { node: string; entorno: string; activoDesde: string; zonaHoraria: string };
  conexiones: { nombre: string; ok: boolean; bd: string; version: string; ms: number }[];
  migraciones: { aplicadas: number; ultima: string | null };
  roles: { rol: string; usuarios: number }[];
  conteos: Record<string, number>;
  responsables: { total: number; unidades: number };
  revisiones: { clave: string; texto: string; total: number; ruta: string }[];
}

export const ETAPAS: Record<Etapa, { texto: string; chip: string; icono: string }> = {
  abierto: { texto: 'En trámite · abierto', chip: 'ok', icono: 'bi-folder2-open' },
  cerrado: { texto: 'En trámite · cerrado', chip: 'guinda', icono: 'bi-folder-check' },
  transferencia: { texto: 'En transferencia primaria', chip: 'aviso', icono: 'bi-truck' },
  concentracion: { texto: 'En Archivo de Concentración', chip: 'info', icono: 'bi-archive' },
};

/** Comparación de texto sin acentos ni mayúsculas. */
export const normaliza = (t: string | null | undefined) =>
  (t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

@Injectable({ providedIn: 'root' })
export class PanelService {
  private http = inject(HttpClient);

  resumen() { return this.http.get<Resumen>(`${API}/resumen`); }
  historico() { return this.http.get<Historico>(`${API}/historico`); }
  catalogos() { return this.http.get<Catalogo[]>(`${API}/catalogos`); }
  series() { return this.http.get<SerieGlobal[]>(`${API}/series`); }
  sistema() { return this.http.get<Sistema>(`${API}/sistema`); }
}
