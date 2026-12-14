import { Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs/operators';
import { AuthService, Documento, respuestaBusqueda } from '../../services/auth.service';
import { GuiaService } from '../../services/guia.service';
import { MENU, MenuGrupo, esGrupo } from './menu';

interface PanelGrupo {
  clave: string;
  grupo: MenuGrupo;
  top: number;
}
@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, RouterLink],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.css',
  host: {
    '(document:keydown.escape)': 'alEscape()',
    '(document:click)': 'cerrarFlotantes()',
  },
})
export class MainLayoutComponent {
  auth = inject(AuthService);
  guia = inject(GuiaService);

  buscar = signal('');
  resultado = signal<respuestaBusqueda | null>(null);
  tabActivo = signal<'digital' | 'fisico'>('digital');
  modalDocumentosAbierto = signal(false);

  textoBuscado = signal('');
  errorBusqueda = signal(false);

  totalResultados = computed(() => {
    const r = this.resultado();
    return r ? r.digital.length + r.fisico.length : 0;
  });

  resultadosTab = computed(() => this.resultado()?.[this.tabActivo()] ?? []);

  seleccionarTab(tipo: 'digital' | 'fisico') {
    this.tabActivo.set(tipo);
  }

  private router = inject(Router);

  readonly esGrupo = esGrupo;
  readonly anio = new Date().getFullYear();

  /** Secciones del menú que el usuario puede ver según sus roles. */
  menu = computed(() => {
    this.auth.roles();
    return MENU.filter((s) => !s.roles || this.auth.hasRole(...s.roles));
  });

  private url = signal(this.router.url);
  sidebarCollapsed = signal(false);
  menuMovil = signal(false);
  usuarioAbierto = signal(false);
  private abiertos = signal<ReadonlySet<string>>(new Set());

  constructor() {
    this.abrirGrupoActivo();
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe((e) => {
        this.url.set(e.urlAfterRedirects);
        this.abrirGrupoActivo();
      });
  }

  /** Grupo cuyo submenú flota junto a la isla (solo con el menú compacto). */
  panel = signal<PanelGrupo | null>(null);

  /**
   * Clave de la única opción marcada. Varias opciones comparten ruta, así que se marca solo
   * una: la de ruta más específica y, si empatan, la primera del menú.
   */
  activa = computed<string | null>(() => {
    const actual = this.url().split(/[?#]/)[0];
    let mejor: string | null = null;
    let largo = 0;
    const probar = (ruta: string, clave: string) => {
      if ((actual === ruta || actual.startsWith(ruta + '/')) && ruta.length > largo) {
        mejor = clave;
        largo = ruta.length;
      }
    };
    this.menu().forEach((seccion, s) =>
      seccion.entradas.forEach((e, i) => {
        if (esGrupo(e)) e.hijos.forEach((h, j) => probar(h.ruta, `${s}-${i}-${j}`));
        else probar(e.ruta, `${s}-${i}`);
      }),
    );
    return mejor;
  });

  grupoActivo(clave: string): boolean {
    return !!this.activa()?.startsWith(clave + '-');
  }

  /** Despliega el grupo que contiene la página actual, para que siempre se vea dónde estás. */
  private abrirGrupoActivo() {
    const claves = new Set(this.abiertos());
    this.menu().forEach((seccion, s) =>
      seccion.entradas.forEach((e, i) => {
        if (esGrupo(e) && this.grupoActivo(`${s}-${i}`)) claves.add(`${s}-${i}`);
      }),
    );
    this.abiertos.set(claves);
  }

  private esMovil(): boolean {
    return typeof window !== 'undefined' && window.matchMedia('(max-width: 992px)').matches;
  }

  toggleSidebar() {
    this.panel.set(null);
    if (this.esMovil()) this.menuMovil.update((v) => !v);
    else this.sidebarCollapsed.update((v) => !v);
  }

  /** Con el menú compacto el grupo abre un panel flotante; expandido, despliega su lista. */
  toggleMenu(key: string, grupo: MenuGrupo, evento: Event) {
    if (this.sidebarCollapsed() && !this.esMovil()) {
      evento.stopPropagation();
      if (this.panel()?.clave === key) return this.panel.set(null);
      const boton = (evento.currentTarget as HTMLElement).getBoundingClientRect();
      const alto = grupo.hijos.length * 40 + 64;
      const top = Math.max(72, Math.min(boton.top - 8, window.innerHeight - alto - 12));
      return this.panel.set({ clave: key, grupo, top });
    }
    const claves = new Set(this.abiertos());
    if (!claves.delete(key)) claves.add(key);
    this.abiertos.set(claves);
  }

  isOpen(key: string): boolean {
    return this.abiertos().has(key);
  }

  alternarUsuario(evento: Event) {
    evento.stopPropagation();
    this.panel.set(null);
    this.usuarioAbierto.update((v) => !v);
  }

  cerrarFlotantes() {
    this.usuarioAbierto.set(false);
    this.panel.set(null);
  }

  alEscape() {
    this.cerrarFlotantes();
    this.menuMovil.set(false);
    this.cerrarModalDocumentos();
  }

  logout() {
    this.auth.logout();
  }

  get initials(): string {
    const name = this.auth.userName();
    return name.split(' ').slice(0, 2).map(w => w[0] ?? '').join('').toUpperCase() || 'U';
  }

  buscarExp() {
    const q = this.buscar().trim();

    if (!q) {
      this.resultado.set(null);
      return;
    }

    this.guia.buscarDocumentos(q).subscribe({
      next: (data: respuestaBusqueda) => {
        this.buscar.set('');
        this.resultado.set(data);
        this.textoBuscado.set(q);
        this.errorBusqueda.set(false);
        this.tabActivo.set(data.digital.length > 0 || data.fisico.length === 0 ? 'digital' : 'fisico');
        this.modalDocumentosAbierto.set(true);
      },
      error: (error) => {
        console.error('Error al buscar documentos:', error);
        this.resultado.set(null);
        this.textoBuscado.set(q);
        this.errorBusqueda.set(true);
        this.modalDocumentosAbierto.set(true);
      },
    });
  }

  tituloResultado(item: Documento): string {
    return item.titulo || item.tipo || item.archivo?.split('/').pop() || 'Documento';
  }

  cerrarModalDocumentos() {
    this.modalDocumentosAbierto.set(false);
  }
}
