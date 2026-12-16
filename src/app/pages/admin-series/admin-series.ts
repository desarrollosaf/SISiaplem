import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { PanelService, SerieGlobal, normaliza } from '../../services/panel.service';
import { InstrumentosNavComponent } from '../../components/instrumentos-nav/instrumentos-nav';

const POR_PAGINA = 20;

@Component({
  selector: 'app-admin-series',
  imports: [RouterLink, FormsModule, InstrumentosNavComponent],
  templateUrl: './admin-series.html',
  styles: `
    .se-filtros { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
    .se-pie { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; padding: 12px 18px; border-top: 1px solid var(--border); font-size: .82rem; color: var(--text-muted); }
    .se-pie div { display: flex; gap: 6px; align-items: center; }
    .se-valor { margin-right: 3px; }
    .se-nombre { min-width: 200px; }
    .se-cod { text-decoration: none; }
    .se-cod:hover { background: #ecd3df; }
    .se-vig { white-space: nowrap; }
    .pg-tabla td, .pg-tabla th { padding-left: 11px; padding-right: 11px; }
    .pg-card-cab h2 { flex: 0 0 auto; }
    .se-filtros { flex: 1; justify-content: flex-end; }
  `,
})
export class AdminSeriesComponent implements OnInit {
  private panel = inject(PanelService);

  cargando = signal(true);
  error = signal('');
  series = signal<SerieGlobal[]>([]);

  busqueda = signal('');
  subfondo = signal('');
  destino = signal('');
  estado = signal('');
  pagina = signal(1);

  subfondos = computed(() => [...new Set(this.series().map((s) => s.subfondo).filter(Boolean))].sort());

  cuenta = computed(() => {
    const s = this.series();
    return {
      total: s.length,
      activas: s.filter((x) => x.activa).length,
      conservacion: s.filter((x) => x.destino === 'Conservación').length,
      conExpedientes: s.filter((x) => x.expedientes > 0).length,
      sinUnidad: s.filter((x) => x.activa && !x.unidad).length,
    };
  });

  filtradas = computed(() => {
    const q = normaliza(this.busqueda().trim());
    const sf = this.subfondo(), de = this.destino(), es = this.estado();
    return this.series().filter(
      (s) =>
        (!sf || s.subfondo === sf) &&
        (!de || (de === 'sin' ? !s.destino : s.destino === de)) &&
        (!es || (es === 'activas' ? s.activa : es === 'inactivas' ? !s.activa : es === 'conExp' ? s.expedientes > 0 : s.activa && !s.unidad)) &&
        (!q || normaliza(`${s.codigo} ${s.nombre} ${s.unidad} ${s.seccion}`).includes(q)),
    );
  });

  paginas = computed(() => Math.max(1, Math.ceil(this.filtradas().length / POR_PAGINA)));
  visibles = computed(() => {
    const p = Math.min(this.pagina(), this.paginas());
    return this.filtradas().slice((p - 1) * POR_PAGINA, p * POR_PAGINA);
  });

  ngOnInit() {
    this.panel.series().subscribe({
      next: (d) => { this.series.set(d); this.cargando.set(false); },
      error: () => { this.error.set('No se pudieron cargar las series documentales.'); this.cargando.set(false); },
    });
  }

  filtrar(campo: 'busqueda' | 'subfondo' | 'destino' | 'estado', valor: string) {
    this[campo].set(valor);
    this.pagina.set(1);
  }

  ir(delta: number) { this.pagina.set(Math.min(this.paginas(), Math.max(1, Math.min(this.pagina(), this.paginas()) + delta))); }

  /** Descarga lo que está filtrado como CSV (se abre en Excel). */
  exportar() {
    const cab = ['Código', 'Tipo', 'Serie', 'Subfondo', 'Sección', 'Unidad administrativa', 'Dependencia', 'Valores', 'Años trámite', 'Años concentración', 'Destino final', 'Técnica', 'Expedientes', 'Estado'];
    const celda = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const filas = this.filtradas().map((s) =>
      [s.codigo, s.tipo, s.nombre, s.subfondo, s.seccion, s.unidad, s.dependencia, s.valores.join(', '), s.anioTramite, s.aniosConcentracion, s.destino, s.tecnica, s.expedientes, s.activa ? 'Activa' : 'Inactiva'].map(celda).join(','),
    );
    const blob = new Blob(['﻿' + [cab.map(celda).join(','), ...filas].join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'series-documentales.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  }
}
