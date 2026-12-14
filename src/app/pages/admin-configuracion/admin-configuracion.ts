import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { PanelService, Sistema } from '../../services/panel.service';

const ROLES: Record<string, string> = {
  ADMIM: 'Administración general del sistema',
  RAT: 'Responsable de Archivo de Trámite',
  RAC: 'Responsable de Archivo de Concentración',
  RAH: 'Responsable de Archivo Histórico',
  TITULAR: 'Titular de unidad administrativa',
};

@Component({
  selector: 'app-admin-configuracion',
  imports: [RouterLink, DatePipe],
  template: `
    <div class="pg-cab">
      <div class="pg-cab-icono"><i class="bi bi-sliders"></i></div>
      <div class="pg-cab-texto">
        <div class="pg-cab-miga">Administración</div>
        <h1>Configuración y estado del sistema</h1>
        <p>Conexiones, perfiles de acceso y puntos del catálogo que requieren atención.</p>
      </div>
      <div class="pg-cab-acc"><button class="pg-btn-claro" (click)="cargar()"><i class="bi bi-arrow-clockwise"></i>Actualizar</button></div>
    </div>

    @if (error()) { <div class="pg-nota pg-error"><i class="bi bi-exclamation-triangle-fill"></i><span>{{ error() }}</span></div> }

    @if (cargando() && !datos()) {
      <div class="pg-card">@for (i of [1,2,3,4]; track i) { <div class="pg-skel"></div> }</div>
    } @else if (datos(); as d) {
      <div class="pg-dos">
        <div class="pg-card">
          <div class="pg-card-cab"><h2><i class="bi bi-hdd-network"></i>Conexiones a base de datos</h2></div>
          <div class="pg-card-cuerpo">
            @for (c of d.conexiones; track c.nombre) {
              <div class="cf-fila">
                <span class="cf-punto" [class.ok]="c.ok"></span>
                <div><b>{{ c.nombre }}</b><small>{{ c.bd || 'sin conexión' }} · {{ c.version }}</small></div>
                <span class="pg-chip" [class.ok]="c.ok" [class.mal]="!c.ok">{{ c.ok ? 'En línea · ' + c.ms + ' ms' : 'Sin respuesta' }}</span>
              </div>
            }
            <div class="cf-fila">
              <span class="cf-punto ok"></span>
              <div><b>Servidor de aplicación</b><small>Node {{ d.servidor.node }} · {{ d.servidor.entorno }} · zona {{ d.servidor.zonaHoraria }}</small></div>
              <span class="pg-chip">Activo desde {{ d.servidor.activoDesde | date:'dd/MM HH:mm' }}</span>
            </div>
            <div class="cf-fila">
              <span class="cf-punto ok"></span>
              <div><b>Estructura de datos</b><small>{{ d.migraciones.aplicadas }} actualizaciones aplicadas</small></div>
              <span class="pg-chip">Última: {{ d.migraciones.ultima ? (d.migraciones.ultima | date:'dd/MM/yyyy') : '—' }}</span>
            </div>
          </div>
        </div>

        <div class="pg-card">
          <div class="pg-card-cab"><h2><i class="bi bi-people"></i>Perfiles de acceso</h2>
            <a class="pg-btn sec chico" routerLink="/admin/usuarios"><i class="bi bi-person-gear"></i>Usuarios y roles</a></div>
          <div class="pg-card-cuerpo">
            @for (r of d.roles; track r.rol) {
              <div class="cf-fila">
                <span class="pg-cod">{{ r.rol }}</span>
                <div><b>{{ nombreRol(r.rol) }}</b></div>
                <span class="pg-chip" [class.guinda]="r.usuarios > 0">{{ r.usuarios }} usuario{{ r.usuarios === 1 ? '' : 's' }}</span>
              </div>
            }
            <div class="cf-fila">
              <span class="pg-cod">SIA</span>
              <div><b>Responsables de archivo registrados</b><small>en {{ d.responsables.unidades }} unidades administrativas</small></div>
              <a class="pg-chip info" routerLink="/admin/responsables/directorio">{{ d.responsables.total }} · ver directorio</a>
            </div>
          </div>
        </div>
      </div>

      <div class="pg-dos">
        <div class="pg-card">
          <div class="pg-card-cab"><h2><i class="bi bi-clipboard-check"></i>Revisión del catálogo</h2></div>
          <div class="pg-card-cuerpo">
            @for (r of d.revisiones; track r.clave) {
              <div class="cf-fila">
                <i class="bi" [class.bi-check-circle-fill]="!r.total" [class.bi-exclamation-triangle-fill]="r.total" [class.cf-bien]="!r.total" [class.cf-ojo]="r.total"></i>
                <div><b>{{ r.texto }}</b></div>
                @if (r.total) { <a class="pg-chip aviso" [routerLink]="r.ruta">{{ r.total }} · revisar</a> } @else { <span class="pg-chip ok">Todo en orden</span> }
              </div>
            }
          </div>
        </div>

        <div class="pg-card">
          <div class="pg-card-cab"><h2><i class="bi bi-database"></i>Contenido</h2></div>
          <div class="pg-card-cuerpo cf-conteos">
            <a routerLink="/admin/series"><b>{{ d.conteos['series'] }}</b>series</a>
            <a routerLink="/admin/series"><b>{{ d.conteos['subseries'] }}</b>subseries</a>
            <a routerLink="/reportes"><b>{{ d.conteos['expedientes'] }}</b>expedientes</a>
            <a routerLink="/reportes"><b>{{ d.conteos['documentos'] }}</b>documentos</a>
            <a routerLink="/admin/avisos"><b>{{ d.conteos['avisos'] }}</b>avisos activos</a>
            <a routerLink="/admin/catalogos"><b>8</b>catálogos</a>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .cf-fila { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-bottom: 1px solid #f0ebee; font-size: .86rem; }
    .cf-fila:last-child { border-bottom: 0; }
    .cf-fila > div { flex: 1; min-width: 0; }
    .cf-fila small { display: block; color: var(--text-muted); font-size: .76rem; }
    .cf-punto { width: 10px; height: 10px; border-radius: 50%; background: #d9534f; flex: none; }
    .cf-punto.ok { background: #2e9d6a; box-shadow: 0 0 0 4px #e3f3ea; }
    .cf-bien { color: #2e9d6a; } .cf-ojo { color: #c27a00; }
    a.pg-chip { text-decoration: none; }
    .cf-conteos { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
    .cf-conteos a { display: block; padding: 12px; border-radius: 12px; background: var(--surface-2); text-decoration: none; color: var(--text-muted); font-size: .78rem; }
    .cf-conteos a:hover { background: #f6e9ef; }
    .cf-conteos b { display: block; font-size: 1.3rem; color: var(--text-dark); font-variant-numeric: tabular-nums; }
  `,
})
export class AdminConfiguracionComponent implements OnInit {
  private panel = inject(PanelService);
  cargando = signal(true);
  error = signal('');
  datos = signal<Sistema | null>(null);

  ngOnInit() { this.cargar(); }

  cargar() {
    this.cargando.set(true);
    this.error.set('');
    this.panel.sistema().subscribe({
      next: (d) => { this.datos.set(d); this.cargando.set(false); },
      error: () => { this.error.set('No se pudo consultar el estado del sistema.'); this.cargando.set(false); },
    });
  }

  nombreRol(r: string) { return ROLES[r] ?? 'Perfil del sistema'; }
}
