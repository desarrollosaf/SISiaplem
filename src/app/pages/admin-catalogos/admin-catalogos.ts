import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { PanelService, Catalogo, normaliza } from '../../services/panel.service';
import { InstrumentosNavComponent } from '../../components/instrumentos-nav/instrumentos-nav';

@Component({
  selector: 'app-admin-catalogos',
  imports: [RouterLink, FormsModule, InstrumentosNavComponent],
  template: `
    <div class="pg-cab">
      <div class="pg-cab-icono"><i class="bi bi-list-ul"></i></div>
      <div class="pg-cab-texto">
        <div class="pg-cab-miga">Instrumentos de control</div>
        <h1>Catálogos</h1>
        <p>Valores de referencia que usa el sistema para clasificar y valorar la documentación.</p>
      </div>
    </div>

    <app-instrumentos-nav activo="catalogos" />

    @if (error()) { <div class="pg-nota pg-error"><i class="bi bi-exclamation-triangle-fill"></i><span>{{ error() }}</span></div> }

    @if (cargando()) {
      <div class="pg-card">@for (i of [1,2,3,4,5]; track i) { <div class="pg-skel"></div> }</div>
    } @else {
      <div class="cat-caja">
        <nav class="cat-nav" aria-label="Catálogos">
          @for (c of catalogos(); track c.clave) {
            <button type="button" [class.activo]="actual()?.clave === c.clave" (click)="elegir(c.clave)">
              <i class="bi" [class]="c.icono"></i><span>{{ c.titulo }}</span><em>{{ c.elementos.length }}</em>
            </button>
          }
        </nav>

        @if (actual(); as c) {
          <div class="pg-card cat-detalle">
            <div class="pg-card-cab">
              <h2><i class="bi" [class]="c.icono"></i>{{ c.titulo }}</h2>
              @if (c.elementos.length > 8) {
                <div class="pg-buscar"><i class="bi bi-search"></i>
                  <input type="search" placeholder="Buscar…" aria-label="Buscar en el catálogo" [ngModel]="busqueda()" (ngModelChange)="busqueda.set($event)"></div>
              }
              @if (c.clave === 'tiposDoc') {
                <a class="pg-btn chico" routerLink="/admin/instrumentos/fichas"><i class="bi bi-pencil"></i>Administrar</a>
              }
            </div>
            <p class="cat-desc">{{ c.descripcion }}</p>
            @if (elementos().length) {
              <div class="pg-tabla-caja cat-scroll">
                <table class="pg-tabla">
                  <thead><tr><th style="width:70px">Clave</th><th>Nombre</th><th>Estado</th>@if (c.uso) { <th class="num">En uso</th> }</tr></thead>
                  <tbody>
                    @for (e of elementos(); track e.id) {
                      <tr>
                        <td><span class="pg-cod">{{ e.id }}</span></td>
                        <td>{{ e.nombre }}</td>
                        <td><span class="pg-chip" [class.ok]="e.activo">{{ e.activo ? 'Activo' : 'Inactivo' }}</span></td>
                        @if (c.uso) { <td class="num">{{ e.usos ?? '—' }} <span class="sub">{{ c.uso }}</span></td> }
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            } @else {
              <div class="pg-vacio"><i class="bi bi-search"></i><b>Sin coincidencias</b><p>Ningún elemento coincide con «{{ busqueda() }}».</p></div>
            }
          </div>
        }
      </div>
    }
  `,
  styles: `
    .cat-caja { display: grid; grid-template-columns: 270px 1fr; gap: 18px; align-items: start; }
    .cat-nav { background: var(--surface); border: 1px solid var(--border); border-radius: 16px; padding: 8px; display: flex; flex-direction: column; gap: 2px; position: sticky; top: 84px; }
    .cat-nav button { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border: 0; border-radius: 10px; background: transparent; text-align: left; font-size: .86rem; font-weight: 600; color: var(--text-dark); cursor: pointer; }
    .cat-nav button:hover { background: #f8f1f5; }
    .cat-nav button.activo { background: #f6e9ef; color: #7a0a3d; }
    .cat-nav button i { color: var(--primary); }
    .cat-nav button span { flex: 1; }
    .cat-nav em { font-style: normal; font-size: .73rem; color: var(--text-muted); background: var(--surface-2); padding: 1px 8px; border-radius: 999px; }
    .cat-desc { margin: 0; padding: 12px 18px; font-size: .85rem; color: var(--text-muted); border-bottom: 1px solid var(--border); }
    .cat-detalle { margin-bottom: 0; }
    .cat-scroll { max-height: calc(100vh - 330px); min-height: 220px; overflow-y: auto; }
    .cat-scroll thead th { position: sticky; top: 0; z-index: 1; }
    .pg-tabla .sub { display: inline; margin-left: 4px; }
    @media (max-width: 900px) { .cat-caja { grid-template-columns: 1fr; } .cat-nav { position: static; flex-direction: row; overflow-x: auto; } .cat-nav button { white-space: nowrap; } }
  `,
})
export class AdminCatalogosComponent implements OnInit {
  private panel = inject(PanelService);
  cargando = signal(true);
  error = signal('');
  catalogos = signal<Catalogo[]>([]);
  clave = signal('');
  busqueda = signal('');

  actual = computed(() => this.catalogos().find((c) => c.clave === this.clave()) ?? this.catalogos()[0] ?? null);
  elementos = computed(() => {
    const q = normaliza(this.busqueda().trim());
    return (this.actual()?.elementos ?? []).filter((e) => !q || normaliza(e.nombre).includes(q));
  });

  ngOnInit() {
    this.panel.catalogos().subscribe({
      next: (d) => { this.catalogos.set(d); this.cargando.set(false); },
      error: () => { this.error.set('No se pudieron cargar los catálogos.'); this.cargando.set(false); },
    });
  }

  elegir(clave: string) { this.clave.set(clave); this.busqueda.set(''); }
}
