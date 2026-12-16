import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { PanelService, Historico, ExpedienteHistorico, SerieHistorica, ETAPAS, normaliza } from '../../services/panel.service';
import { GuiaService } from '../../services/guia.service';
import { ConcentracionService } from '../../services/concentracion.service';
import { AuthService } from '../../services/auth.service';
import { ArchivosService } from '../../services/archivos.service';

type Vista = 'fondos' | 'consulta' | 'digitalizacion' | 'conservacion';

const VISTAS: Record<Vista, { titulo: string; icono: string; sub: string }> = {
  fondos: { titulo: 'Fondo documental', icono: 'bi-collection', sub: 'Series y subseries cuyo destino final es la conservación permanente.' },
  consulta: { titulo: 'Consulta', icono: 'bi-search', sub: 'Localiza expedientes con valor histórico y revisa su índice.' },
  digitalizacion: { titulo: 'Digitalización', icono: 'bi-camera', sub: 'Avance de documentos con archivo digital en los expedientes de conservación.' },
  conservacion: { titulo: 'Conservación', icono: 'bi-shield-check', sub: 'Plazos de guarda y fecha estimada de ingreso al Archivo Histórico.' },
};

@Component({
  selector: 'app-historico',
  imports: [RouterLink, FormsModule, DatePipe],
  templateUrl: './historico.html',
  styleUrl: './historico.css',
})
export class HistoricoComponent implements OnInit {
  protected archivos = inject(ArchivosService);
  private panel = inject(PanelService);
  private guia = inject(GuiaService);
  private conc = inject(ConcentracionService);
  private auth = inject(AuthService);
  private route = inject(ActivatedRoute);

  readonly vistas = Object.entries(VISTAS).map(([clave, v]) => ({ clave: clave as Vista, ...v }));
  readonly etapas = ETAPAS;

  vista = toSignal(this.route.data.pipe(map((d) => (d['vista'] as Vista) ?? 'fondos')), { initialValue: 'fondos' as Vista });
  info = computed(() => VISTAS[this.vista()]);

  cargando = signal(true);
  error = signal('');
  datos = signal<Historico | null>(null);
  busqueda = signal('');
  etapa = signal('');
  serieSel = signal('');

  /** Series agrupadas por subfondo y sección. */
  fondos = computed(() => {
    const q = normaliza(this.busqueda().trim());
    const sub = new Map<string, Map<string, SerieHistorica[]>>();
    for (const s of this.datos()?.series ?? []) {
      if (q && !normaliza(`${s.codigo} ${s.nombre} ${s.unidad} ${s.seccion}`).includes(q)) continue;
      if (!sub.has(s.subfondo)) sub.set(s.subfondo, new Map());
      const sec = sub.get(s.subfondo)!;
      if (!sec.has(s.seccion)) sec.set(s.seccion, []);
      sec.get(s.seccion)!.push(s);
    }
    return [...sub.entries()].map(([subfondo, secs]) => ({
      subfondo,
      total: [...secs.values()].reduce((a, l) => a + l.length, 0),
      secciones: [...secs.entries()].map(([seccion, series]) => ({ seccion, series })),
    }));
  });

  expedientes = computed<ExpedienteHistorico[]>(() => {
    const q = normaliza(this.busqueda().trim());
    const et = this.etapa();
    const cl = this.serieSel();
    return (this.datos()?.expedientes ?? []).filter(
      (e) =>
        (!et || e.etapa === et) &&
        (!cl || e.clave === cl) &&
        (!q || normaliza(`${e.nombre} ${e.codigo} ${e.serie} ${e.unidad} ${e.anio}`).includes(q)),
    );
  });

  porIngreso = computed(() =>
    [...this.expedientes()].sort((a, b) => (a.ingresoEstimado ?? '9999').localeCompare(b.ingresoEstimado ?? '9999')),
  );

  avance = computed(() => {
    const r = this.datos()?.resumen;
    return r && r.documentos ? Math.round((r.digitalizados / r.documentos) * 100) : 0;
  });

  ngOnInit() {
    this.panel.historico().subscribe({
      next: (d) => { this.datos.set(d); this.cargando.set(false); },
      error: (e) => {
        this.error.set(e?.status === 403 ? 'Tu perfil no tiene acceso al Archivo Histórico.' : 'No se pudo cargar el Archivo Histórico. Intenta de nuevo.');
        this.cargando.set(false);
      },
    });
  }

  pct(e: ExpedienteHistorico) { return e.documentos ? Math.round((e.digitalizados / e.documentos) * 100) : 0; }

  vigencia(s: SerieHistorica) {
    if (s.anioTramite == null && s.aniosConcentracion == null) return '—';
    return `${s.anioTramite ?? 0} + ${s.aniosConcentracion ?? 0} años`;
  }

  indice(id: number, tipo: 'fisico' | 'electronico') { this.archivos.abrir(this.guia.getIndiceUrl(id, tipo)); }
  transferenciaSecundaria() { this.archivos.abrir(this.conc.getTransferenciaSecundariaUrl(this.auth.userRfc())); }
  calendario() { this.archivos.abrir(this.conc.getCalendarioCaducidadesUrl(this.auth.userRfc())); }
}
