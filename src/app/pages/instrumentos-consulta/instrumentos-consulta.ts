import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GuiaService, Serie } from '../../services/guia.service';
import { ResponsablesService, ResponsableItem } from '../../services/responsables.service';
import { AuthService } from '../../services/auth.service';
import { ArchivosService } from '../../services/archivos.service';
import { SearchableSelectComponent, SearchableOption } from '../../components/searchable-select/searchable-select';

@Component({
  selector: 'app-instrumentos-consulta',
  imports: [RouterLink, SearchableSelectComponent],
  template: `
    <div class="pg-cab">
      <div class="pg-cab-icono"><i class="bi bi-binoculars"></i></div>
      <div class="pg-cab-texto">
        <div class="pg-cab-miga">Instrumentos de consulta</div>
        <h1>Guía simple e inventarios</h1>
        <p>Genera los formatos oficiales en PDF con la información vigente del archivo de trámite.</p>
      </div>
      <div class="pg-cab-acc"><a class="pg-btn-borde" routerLink="/tramite/inventario"><i class="bi bi-folder2-open"></i>Ver guía en pantalla</a></div>
    </div>

    @if (esAdmin) {
      <div class="pg-card ic-quien-caja">
        <div class="pg-card-cab"><h2><i class="bi bi-person-badge"></i>¿De qué responsable de archivo?</h2></div>
        <div class="pg-card-cuerpo ic-quien">
          <app-searchable-select [options]="opciones()" [value]="rfc()" (valueChange)="elegir($event)"
                                 placeholder="Buscar responsable o unidad…" emptyLabel="— Selecciona un responsable —" />
          <small>Los formatos se arman con las series de las unidades a cargo del responsable elegido.</small>
        </div>
      </div>
    }

    @if (!rfc()) {
      <div class="pg-card"><div class="pg-vacio"><i class="bi bi-person-badge"></i><b>Elige un responsable</b><p>Selecciona de quién quieres generar la guía y los inventarios.</p></div></div>
    } @else {
      <div class="pg-tiles">
        <div class="pg-tile"><div class="pg-tile-icono"><i class="bi bi-building"></i></div>
          <div><div class="pg-tile-valor">{{ cargando() ? '…' : cuenta().unidades }}</div><div class="pg-tile-etq">Unidades administrativas</div></div></div>
        <div class="pg-tile"><div class="pg-tile-icono azul"><i class="bi bi-journals"></i></div>
          <div><div class="pg-tile-valor">{{ cargando() ? '…' : cuenta().series }}</div><div class="pg-tile-etq">Series y subseries</div></div></div>
        <div class="pg-tile"><div class="pg-tile-icono verde"><i class="bi bi-folder2"></i></div>
          <div><div class="pg-tile-valor">{{ cargando() ? '…' : cuenta().expedientes }}</div><div class="pg-tile-etq">Expedientes que se incluirán</div></div></div>
      </div>

      @if (!cargando() && !cuenta().series) {
        <div class="pg-nota"><i class="bi bi-info-circle-fill"></i><span>Este responsable no tiene series asignadas, así que los formatos saldrían vacíos.</span></div>
      }

      <div class="ic-formatos">
        @for (f of formatos; track f.clave) {
          <div class="pg-card ic-formato">
            <div class="ic-icono"><i class="bi" [class]="f.icono"></i></div>
            <h2>{{ f.titulo }}</h2>
            <p>{{ f.detalle }}</p>
            <ul>@for (c of f.contiene; track c) { <li><i class="bi bi-check2"></i>{{ c }}</li> }</ul>
            <button class="pg-btn" (click)="generar(f.clave)" [disabled]="cargando()"><i class="bi bi-file-earmark-pdf"></i>Generar PDF</button>
          </div>
        }
      </div>
    }
  `,
  styles: `
    /* La lista del buscador sobresale de la tarjeta: no se recorta y queda por encima de lo demás. */
    .ic-quien-caja { overflow: visible; position: relative; z-index: 5; }
    .ic-quien { max-width: 560px; }
    .ic-quien small { display: block; margin-top: 8px; color: var(--text-muted); font-size: .78rem; }
    .ic-formatos { display: grid; gap: 18px; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); }
    .ic-formato { padding: 20px; margin: 0; display: flex; flex-direction: column; overflow: visible; }
    .ic-icono { width: 46px; height: 46px; border-radius: 13px; display: grid; place-items: center; font-size: 1.3rem; background: #f9f1f4; color: var(--primary); margin-bottom: 12px; }
    .ic-formato h2 { font-size: 1rem; font-weight: 700; margin-bottom: 4px; }
    .ic-formato p { font-size: .84rem; color: var(--text-muted); margin-bottom: 10px; }
    .ic-formato ul { list-style: none; padding: 0; margin: 0 0 16px; font-size: .82rem; flex: 1; }
    .ic-formato li { padding: 3px 0; }
    .ic-formato li i { color: #2e9d6a; margin-right: 7px; }
    .ic-formato .pg-btn { align-self: flex-start; }
  `,
})
export class InstrumentosConsultaComponent implements OnInit {
  protected archivos = inject(ArchivosService);
  private guia = inject(GuiaService);
  private responsablesSvc = inject(ResponsablesService);
  private auth = inject(AuthService);

  readonly esAdmin = this.auth.roles().includes('ADMIM');
  readonly formatos = [
    { clave: 'guia', icono: 'bi-file-text', titulo: 'Guía simple de archivos', detalle: 'Descripción general de las series que resguarda cada unidad (Anexo 1).', contiene: ['Código y serie o subserie', 'Cantidad de expedientes y documentos', 'Fechas extremas'] },
    { clave: 'inventario', icono: 'bi-list-check', titulo: 'Inventario general de trámite', detalle: 'Relación de los expedientes del archivo de trámite (Anexo 2).', contiene: ['Nombre y código de cada expediente', 'Total de legajos y documentos', 'Fechas extremas'] },
    { clave: 'baja', icono: 'bi-trash3', titulo: 'Relación de baja documental', detalle: 'Documentos desincorporados susceptibles de baja en trámite (Anexo 5).', contiene: ['Descripción conforme al CADIDO', 'Periodos, documentos y cajas', 'Tipo de soporte'] },
  ] as const;

  rfc = signal<string | null>(this.esAdmin ? null : this.auth.userRfc());
  responsables = signal<ResponsableItem[]>([]);
  series = signal<Serie[]>([]);
  cargando = signal(false);

  opciones = computed<SearchableOption[]>(() => {
    const porRfc = new Map<string, { nombre: string; unidades: string[] }>();
    for (const r of this.responsables()) {
      if (!r.status) continue;
      const x = porRfc.get(r.rfc_responsable) ?? { nombre: r.nombre_responsable, unidades: [] };
      if (r.nombre_departamento && !x.unidades.includes(r.nombre_departamento)) x.unidades.push(r.nombre_departamento);
      porRfc.set(r.rfc_responsable, x);
    }
    return [...porRfc.entries()]
      .map(([value, x]) => ({ value, label: x.nombre || value, sublabel: x.unidades.join(' · ') }))
      .sort((a, b) => a.label.localeCompare(b.label));
  });

  cuenta = computed(() => {
    const s = this.series();
    return {
      unidades: new Set(s.map((x) => x.departamento_id)).size,
      series: s.length + s.reduce((a, x) => a + x.subseries.length, 0),
      expedientes: s.reduce((a, x) => a + x.total_expedientes + x.subseries.reduce((b, y) => b + y.total_expedientes, 0), 0),
    };
  });

  ngOnInit() {
    if (this.esAdmin) this.responsablesSvc.getAll().subscribe({ next: (d) => this.responsables.set(d) });
    if (this.rfc()) this.cargar();
  }

  elegir(rfc: string | null) {
    this.rfc.set(rfc);
    this.series.set([]);
    if (rfc) this.cargar();
  }

  private cargar() {
    this.cargando.set(true);
    this.guia.getInventario(this.rfc()!).subscribe({
      next: (d) => { this.series.set(d); this.cargando.set(false); },
      error: () => this.cargando.set(false),
    });
  }

  generar(clave: 'guia' | 'inventario' | 'baja') {
    const rfc = this.rfc();
    if (!rfc) return;
    const url = clave === 'guia' ? this.guia.getGuiaSimpleUrl(rfc) : clave === 'inventario' ? this.guia.getInventarioGeneralUrl(rfc) : this.guia.getRelacionBajaUrl(rfc);
    this.archivos.abrir(url);
  }
}
