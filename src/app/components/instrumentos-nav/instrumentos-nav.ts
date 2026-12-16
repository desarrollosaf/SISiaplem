import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';

export type Instrumento = 'cgca' | 'cadido' | 'fichas' | 'series' | 'catalogos';

/** Barra común de los Instrumentos de control: el mismo recorrido en todas sus pantallas. */
@Component({
  selector: 'app-instrumentos-nav',
  imports: [RouterLink],
  template: `
    <nav class="pg-tabs" aria-label="Instrumentos de control">
      @for (i of items; track i.clave) {
        <a class="pg-tab" [class.activo]="activo === i.clave" [routerLink]="i.ruta" [attr.aria-current]="activo === i.clave ? 'page' : null">
          <i class="bi" [class]="i.icono"></i>{{ i.texto }}
        </a>
      }
    </nav>
  `,
})
export class InstrumentosNavComponent {
  @Input() activo: Instrumento = 'cgca';

  readonly items: { clave: Instrumento; texto: string; icono: string; ruta: string }[] = [
    { clave: 'cgca', texto: 'Cuadro de clasificación (CGCA)', icono: 'bi-diagram-3', ruta: '/admin/instrumentos/cgca' },
    { clave: 'cadido', texto: 'Disposición documental (CADIDO)', icono: 'bi-journal-bookmark', ruta: '/control/cadido' },
    { clave: 'fichas', texto: 'Fichas de valoración', icono: 'bi-file-earmark-text', ruta: '/admin/instrumentos/fichas' },
    { clave: 'series', texto: 'Series documentales', icono: 'bi-journals', ruta: '/admin/series' },
    { clave: 'catalogos', texto: 'Catálogos', icono: 'bi-list-ul', ruta: '/admin/catalogos' },
  ];
}
