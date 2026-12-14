import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import {
  Arbol,
  DetalleDepartamento,
  EstructuraService,
  NodoDepartamento,
  NodoDependencia,
  NodoDireccion,
  Totales,
} from '../../services/estructura.service';

type Nivel = 'dependencia' | 'direccion' | 'departamento';

interface Seleccion {
  nivel: Nivel;
  nodo: NodoDependencia | NodoDireccion | NodoDepartamento;
  /** Ruta de nombres desde la dependencia, para ubicar la unidad. */
  ruta: string[];
}

const normalizar = (t: string) =>
  t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const expedientes = (t: Totales) => t.expedientesAbiertos + t.expedientesCerrados;
const tieneArchivo = (t: Totales) => Object.values(t).some((v) => v > 0);

/** Id reservado para agrupar los departamentos cuya dependencia ya no existe en el catálogo. */
const SIN_DEPENDENCIA = 0;

@Component({
  selector: 'app-admin-estructura',
  imports: [RouterLink, DatePipe, NgTemplateOutlet],
  templateUrl: './admin-estructura.html',
  styleUrl: './admin-estructura.css',
})
export class AdminEstructuraComponent {
  private svc = inject(EstructuraService);

  readonly expedientes = expedientes;
  readonly tieneArchivo = tieneArchivo;

  arbol = signal<Arbol | null>(null);
  cargando = signal(true);
  error = signal(false);

  busqueda = signal('');
  soloConArchivo = signal(false);
  private abiertos = signal<ReadonlySet<string>>(new Set());

  seleccion = signal<Seleccion | null>(null);
  detalle = signal<DetalleDepartamento | null>(null);
  cargandoDetalle = signal(false);
  errorDetalle = signal(false);

  /** Dependencias del catálogo más, si hace falta, el grupo de departamentos sin dependencia. */
  private dependencias = computed<NodoDependencia[]>(() => {
    const a = this.arbol();
    if (!a) return [];
    if (!a.departamentosSinDependencia.length) return a.dependencias;
    const totales: Totales = {
      series: 0, subseries: 0, expedientesAbiertos: 0, expedientesCerrados: 0,
      responsables: 0, transferencias: 0, consultas: 0,
    };
    for (const d of a.departamentosSinDependencia) {
      for (const k of Object.keys(totales) as (keyof Totales)[]) totales[k] += d.totales[k];
    }
    return [
      ...a.dependencias,
      {
        id: SIN_DEPENDENCIA,
        nombre: 'Sin dependencia asignada',
        activo: true,
        totales,
        subfondos: [],
        direcciones: [],
        departamentosDirectos: a.departamentosSinDependencia,
      },
    ];
  });

  /** Árbol tras aplicar la búsqueda y el filtro "solo con archivo". */
  visibles = computed<NodoDependencia[]>(() => {
    const q = normalizar(this.busqueda().trim());
    const solo = this.soloConArchivo();
    const coincide = (nombre: string) => !q || normalizar(nombre).includes(q);
    const pasa = (d: NodoDepartamento, padreCoincide: boolean) =>
      (padreCoincide || coincide(d.nombre)) && (!solo || tieneArchivo(d.totales));

    const resultado: NodoDependencia[] = [];
    for (const dep of this.dependencias()) {
      // Si el nombre del padre coincide se muestran todos sus hijos.
      const depCoincide = !!q && coincide(dep.nombre);
      const direcciones: NodoDireccion[] = [];
      for (const dir of dep.direcciones) {
        const dirCoincide = depCoincide || (!!q && coincide(dir.nombre));
        const departamentos = dir.departamentos.filter((d) => pasa(d, dirCoincide || !q));
        if (departamentos.length || ((dirCoincide || !q) && !solo)) direcciones.push({ ...dir, departamentos });
      }
      const departamentosDirectos = dep.departamentosDirectos.filter((d) => pasa(d, depCoincide || !q));
      if (direcciones.length || departamentosDirectos.length || ((depCoincide || !q) && !solo)) {
        resultado.push({ ...dep, direcciones, departamentosDirectos });
      }
    }
    return resultado;
  });

  filtrando = computed(() => !!this.busqueda().trim() || this.soloConArchivo());

  constructor() {
    this.cargar();
  }

  cargar() {
    this.cargando.set(true);
    this.error.set(false);
    this.svc.arbol().subscribe({
      next: (a) => {
        this.arbol.set(a);
        this.cargando.set(false);
        // Con pocas dependencias conviene mostrar el primer nivel ya desplegado.
        if (a.dependencias.length <= 6) this.abiertos.set(new Set(a.dependencias.map((d) => `dep-${d.id}`)));
      },
      error: () => {
        this.error.set(true);
        this.cargando.set(false);
      },
    });
  }

  /** Mientras se filtra todo aparece desplegado, para ver las coincidencias sin dar clics. */
  abierto(clave: string): boolean {
    return this.filtrando() || this.abiertos().has(clave);
  }

  alternar(clave: string) {
    if (this.filtrando()) return;
    const claves = new Set(this.abiertos());
    if (!claves.delete(clave)) claves.add(clave);
    this.abiertos.set(claves);
  }

  expandirTodo() {
    const claves = new Set<string>();
    for (const dep of this.dependencias()) {
      claves.add(`dep-${dep.id}`);
      dep.direcciones.forEach((dir) => claves.add(`dir-${dir.id}`));
    }
    this.abiertos.set(claves);
  }

  contraerTodo() {
    this.abiertos.set(new Set());
  }

  limpiarFiltros() {
    this.busqueda.set('');
    this.soloConArchivo.set(false);
  }

  esSeleccion(nivel: Nivel, id: number): boolean {
    const s = this.seleccion();
    return !!s && s.nivel === nivel && s.nodo.id === id;
  }

  seleccionar(nivel: Nivel, nodo: Seleccion['nodo'], ruta: string[]) {
    this.seleccion.set({ nivel, nodo, ruta });
    this.detalle.set(null);
    this.errorDetalle.set(false);
    if (nivel !== 'departamento') return;

    this.cargandoDetalle.set(true);
    this.svc.departamento(nodo.id).subscribe({
      next: (d) => {
        // Otra unidad pudo seleccionarse mientras llegaba la respuesta.
        if (!this.esSeleccion('departamento', d.id)) return;
        this.detalle.set(d);
        this.cargandoDetalle.set(false);
      },
      error: () => {
        if (!this.esSeleccion('departamento', nodo.id)) return;
        this.errorDetalle.set(true);
        this.cargandoDetalle.set(false);
      },
    });
  }

  /** Abre una unidad hija desde el panel y deja desplegada su rama en el árbol. */
  abrirHijo(nivel: Nivel, nodo: Seleccion['nodo']) {
    const padre = this.seleccion();
    if (!padre) return;
    const claves = new Set(this.abiertos());
    claves.add(`${padre.nivel === 'dependencia' ? 'dep' : 'dir'}-${padre.nodo.id}`);
    this.abiertos.set(claves);
    this.seleccionar(nivel, nodo, [...padre.ruta, padre.nodo.nombre]);
  }

  cerrarDetalle() {
    this.seleccion.set(null);
    this.detalle.set(null);
  }

  /** Hijos directos de la unidad seleccionada (para dependencias y direcciones). */
  hijos = computed(() => {
    const s = this.seleccion();
    if (!s || s.nivel === 'departamento') return [];
    if (s.nivel === 'direccion') {
      return (s.nodo as NodoDireccion).departamentos.map((d) => ({ nivel: 'departamento' as Nivel, nodo: d }));
    }
    const dep = s.nodo as NodoDependencia;
    return [
      ...dep.direcciones.map((d) => ({ nivel: 'direccion' as Nivel, nodo: d as Seleccion['nodo'] })),
      ...dep.departamentosDirectos.map((d) => ({ nivel: 'departamento' as Nivel, nodo: d as Seleccion['nodo'] })),
    ];
  });

  subfondos = computed(() => {
    const s = this.seleccion();
    return s?.nivel === 'dependencia' ? (s.nodo as NodoDependencia).subfondos : [];
  });

  etiquetaNivel(nivel: Nivel): string {
    return nivel === 'dependencia' ? 'Dependencia' : nivel === 'direccion' ? 'Dirección' : 'Departamento';
  }

  iconoNivel(nivel: Nivel): string {
    return nivel === 'dependencia' ? 'bi-bank' : nivel === 'direccion' ? 'bi-building' : 'bi-folder2';
  }
}
