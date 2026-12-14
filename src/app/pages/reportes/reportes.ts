import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { PanelService, Resumen } from '../../services/panel.service';
import { GuiaService } from '../../services/guia.service';
import { ConcentracionService } from '../../services/concentracion.service';
import { AuthService } from '../../services/auth.service';

const ESTADOS_TICKET: Record<string, string> = {
  nuevo: 'Nuevas', en_proceso: 'En proceso', asignado: 'Asignadas', programado: 'Programadas',
  cerrado: 'Cerradas', cancelado: 'Canceladas', pendiente_titular: 'Pendiente de titular',
};

interface Descarga { titulo: string; detalle: string; icono: string; url: () => string }

@Component({
  selector: 'app-reportes',
  imports: [DatePipe],
  templateUrl: './reportes.html',
  styleUrl: './reportes.css',
})
export class ReportesComponent implements OnInit {
  private panel = inject(PanelService);
  private guia = inject(GuiaService);
  private conc = inject(ConcentracionService);
  protected auth = inject(AuthService);

  cargando = signal(true);
  error = signal('');
  r = signal<Resumen | null>(null);

  /** Etapas del ciclo de vida, en orden, con su proporción del total. */
  ciclo = computed(() => {
    const e = this.r()?.expedientes;
    if (!e) return [];
    const t = e.total || 1;
    return [
      { etq: 'En trámite · abiertos', n: e.abiertos, color: '#960048' },
      { etq: 'En trámite · cerrados', n: e.cerrados, color: '#c2518a' },
      { etq: 'En transferencia primaria', n: e.enTransferencia, color: '#d99a2b' },
      { etq: 'En Archivo de Concentración', n: e.enConcentracion, color: '#2f6fd0' },
    ].map((x) => ({ ...x, pct: (x.n / t) * 100 }));
  });

  maxAnio = computed(() => Math.max(1, ...(this.r()?.porAnio ?? []).map((a) => a.abiertos + a.cerrados)));
  maxUnidad = computed(() => Math.max(1, ...(this.r()?.porUnidad ?? []).map((u) => u.total)));
  maxSerie = computed(() => Math.max(1, ...(this.r()?.topSeries ?? []).map((u) => u.total)));
  maxClasif = computed(() => Math.max(1, ...(this.r()?.porClasificacion ?? []).map((u) => u.total)));
  totalAsesorias = computed(() => (this.r()?.asesorias ?? []).reduce((a, x) => a + x.total, 0));
  totalTransf = computed(() => { const t = this.r()?.transferencias; return t ? t.pendiente + t.autorizada + t.rechazada + t.recibida : 0; });

  descargas = computed<Descarga[]>(() => {
    const rfc = this.auth.userRfc();
    const lista: Descarga[] = [];
    if (this.auth.hasRole('RAT')) {
      lista.push(
        { titulo: 'Guía simple de archivos', detalle: 'Series y volumen de tu archivo de trámite', icono: 'bi-file-text', url: () => this.guia.getGuiaSimpleUrl(rfc) },
        { titulo: 'Inventario general de trámite', detalle: 'Relación de expedientes por serie', icono: 'bi-list-check', url: () => this.guia.getInventarioGeneralUrl(rfc) },
        { titulo: 'Relación de baja documental', detalle: 'Expedientes propuestos para baja', icono: 'bi-trash3', url: () => this.guia.getRelacionBajaUrl(rfc) },
      );
    }
    if (this.auth.hasRole('RAC')) {
      lista.push(
        { titulo: 'Inventario general de Concentración', detalle: 'Expedientes en custodia', icono: 'bi-archive', url: () => this.conc.getInventarioGeneralUrl(rfc) },
        { titulo: 'Calendario de caducidades', detalle: 'Vencimiento de plazos de guarda', icono: 'bi-calendar3', url: () => this.conc.getCalendarioCaducidadesUrl(rfc) },
        { titulo: 'Inventario de baja documental', detalle: 'Expedientes con destino de eliminación', icono: 'bi-trash3', url: () => this.conc.getBajaDocumentalUrl(rfc) },
        { titulo: 'Inventario de transferencia secundaria', detalle: 'Expedientes con destino al Histórico', icono: 'bi-send', url: () => this.conc.getTransferenciaSecundariaUrl(rfc) },
      );
    }
    return lista;
  });

  ngOnInit() {
    this.panel.resumen().subscribe({
      next: (d) => { this.r.set(d); this.cargando.set(false); },
      error: () => { this.error.set('No se pudieron calcular las estadísticas. Intenta de nuevo.'); this.cargando.set(false); },
    });
  }

  estadoTicket(e: string) { return ESTADOS_TICKET[e] ?? e.replace(/_/g, ' '); }
  abrir(d: Descarga) { window.open(d.url(), '_blank'); }
  imprimir() { window.print(); }
}
