import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';

const API = `${environment.endpoint}api/estructura`;

/** Lo que resguarda una unidad, o la suma de las que dependen de ella. */
export interface Totales {
  series: number;
  subseries: number;
  expedientesAbiertos: number;
  expedientesCerrados: number;
  responsables: number;
  transferencias: number;
  consultas: number;
}

export interface NodoDepartamento {
  id: number;
  nombre: string;
  activo: boolean;
  totales: Totales;
}

export interface NodoDireccion extends NodoDepartamento {
  departamentos: NodoDepartamento[];
}

export interface NodoDependencia extends NodoDepartamento {
  subfondos: { id: number; codigo: string; nombre: string }[];
  direcciones: NodoDireccion[];
  departamentosDirectos: NodoDepartamento[];
}

export interface Arbol {
  resumen: {
    dependencias: number;
    direcciones: number;
    departamentos: number;
    departamentosConArchivo: number;
    totales: Totales;
  };
  dependencias: NodoDependencia[];
  departamentosSinDependencia: NodoDepartamento[];
}

export interface ConteoExpedientes {
  abiertos: number;
  cerrados: number;
}

export interface DetalleDepartamento {
  id: number;
  nombre: string;
  activo: boolean;
  dependencia: string | null;
  direccion: string | null;
  responsables: { id: number; rfc: string; nombre: string; email: string | null; tel: string | null; ext: string | null; activo: boolean }[];
  secciones: { id: number; codigo: string; nombre: string }[];
  series: {
    id: number;
    codigo: string;
    nombre: string;
    activa: boolean;
    /** false: la serie es de otro departamento y aquí solo se usan algunas de sus subseries. */
    propia: boolean;
    expedientes: ConteoExpedientes;
    subseries: { id: number; codigo: string; nombre: string; activa: boolean; expedientes: ConteoExpedientes }[];
  }[];
  expedientes: ConteoExpedientes & {
    recientes: {
      id: number;
      nombre: string;
      anio: string | null;
      cerrado: boolean;
      fechaCierre: string | null;
      clasificacion: string | null;
      transferido: boolean;
    }[];
  };
  transferencias: { id: number; estado: string; solicita: string; fecha: string; cajas: number | null; fojas: number | null }[];
  consultas: { id: number; estado: string; solicita: string; fecha: string; fechaLimite: string | null }[];
}

@Injectable({ providedIn: 'root' })
export class EstructuraService {
  private http = inject(HttpClient);

  arbol() {
    return this.http.get<Arbol>(`${API}/arbol`);
  }

  departamento(id: number) {
    return this.http.get<DetalleDepartamento>(`${API}/departamento/${id}`);
  }
}
