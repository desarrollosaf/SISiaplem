import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { GuiaService, Serie, TipoTratamiento, ServidorPublico, Expediente } from '../../services/guia.service';
import { AuthService } from '../../services/auth.service';
import { normaliza } from '../../services/panel.service';
import { SearchableSelectComponent, SearchableOption } from '../../components/searchable-select/searchable-select';

interface Destino {
  clave: string;
  tipo: 'serie' | 'subserie';
  id: number;
  codigo: string;
  nombre: string;
  serie: string;
  unidad: string;
  expedientes: number;
}

@Component({
  selector: 'app-tramite-nuevo-expediente',
  imports: [RouterLink, FormsModule, SearchableSelectComponent],
  templateUrl: './tramite-nuevo-expediente.html',
  styleUrl: './tramite-nuevo-expediente.css',
})
export class TramiteNuevoExpedienteComponent implements OnInit {
  private guia = inject(GuiaService);
  private auth = inject(AuthService);

  cargando = signal(true);
  error = signal('');
  series = signal<Serie[]>([]);
  tipos = signal<TipoTratamiento[]>([]);
  servidores = signal<ServidorPublico[]>([]);

  busqueda = signal('');
  elegido = signal<Destino | null>(null);

  nombre = signal('');
  anio = signal(String(new Date().getFullYear()));
  tipo = signal(0);
  asignar = signal(false);
  responsable = signal<string | null>(null);

  guardando = signal(false);
  errorGuardar = signal('');
  creado = signal<Expediente | null>(null);

  /** Series y subseries del usuario, igual que en la Guía de Archivos. */
  destinos = computed<Destino[]>(() => {
    const lista: Destino[] = [];
    for (const s of this.series()) {
      const unidad = s.departamento_nombre ?? 'Sin unidad asignada';
      lista.push({ clave: `s${s.id}`, tipo: 'serie', id: s.id, codigo: s.codigo, nombre: s.serie, serie: '', unidad, expedientes: s.total_expedientes });
      for (const ss of s.subseries) {
        lista.push({ clave: `ss${ss.id}`, tipo: 'subserie', id: ss.id, codigo: ss.codigo, nombre: ss.subserie, serie: `${s.codigo} ${s.serie}`, unidad, expedientes: ss.total_expedientes });
      }
    }
    return lista;
  });

  grupos = computed(() => {
    const q = normaliza(this.busqueda().trim());
    const mapa = new Map<string, Destino[]>();
    for (const d of this.destinos()) {
      if (q && !normaliza(`${d.codigo} ${d.nombre} ${d.serie}`).includes(q)) continue;
      if (!mapa.has(d.unidad)) mapa.set(d.unidad, []);
      mapa.get(d.unidad)!.push(d);
    }
    return [...mapa.entries()].map(([unidad, items]) => ({ unidad, items })).sort((a, b) => a.unidad.localeCompare(b.unidad));
  });

  servidoresOpc = computed<SearchableOption[]>(() =>
    this.servidores().map((s) => ({ value: s.N_Usuario, label: s.Nombre, sublabel: s.N_Usuario })),
  );

  anioValido = computed(() => /^\d{4}$/.test(this.anio()) && +this.anio() >= 1900 && +this.anio() <= new Date().getFullYear() + 1);
  valido = computed(
    () => !!this.elegido() && this.nombre().trim().length >= 3 && this.anioValido() && this.tipo() > 0 && (!this.asignar() || !!this.responsable()),
  );
  paso = computed(() => (this.creado() ? 3 : this.elegido() ? 2 : 1));

  ngOnInit() {
    this.guia.getInventario(this.auth.userRfc()).subscribe({
      next: (d) => { this.series.set(d); this.cargando.set(false); },
      error: () => { this.error.set('No se pudo cargar tu cuadro de clasificación. Intenta de nuevo.'); this.cargando.set(false); },
    });
    this.guia.getTiposTratamiento().subscribe({ next: (d) => this.tipos.set(d) });
    this.guia.getServidoresPublicos().subscribe({ next: (d) => this.servidores.set(d) });
  }

  elegir(d: Destino) {
    this.elegido.set(d);
    this.errorGuardar.set('');
  }

  cambiarSerie() {
    this.elegido.set(null);
  }

  guardar() {
    const d = this.elegido();
    if (!d || !this.valido() || this.guardando()) return;
    this.guardando.set(true);
    this.errorGuardar.set('');
    this.guia
      .crearExpediente({
        ...(d.tipo === 'serie' ? { id_serie: d.id } : { id_subserie: d.id }),
        nombre_ex: this.nombre().trim(),
        anio: this.anio(),
        id_tipo_expediente: this.tipo(),
        rfc_usuario_expediente: this.asignar() ? (this.responsable() ?? undefined) : undefined,
      })
      .subscribe({
        next: (e) => { this.creado.set(e); this.guardando.set(false); },
        error: () => { this.errorGuardar.set('No se pudo crear el expediente. Revisa los datos e intenta de nuevo.'); this.guardando.set(false); },
      });
  }

  otro() {
    this.creado.set(null);
    this.nombre.set('');
    this.asignar.set(false);
    this.responsable.set(null);
  }
}
