import { Component, OnInit, signal, computed } from '@angular/core';
import { CadidoSevice, CadidoInt, detalle, serieI, subseriesI, valoresI, DestinoI, FormSerie, resultado, BitacoraItem } from '../../../services/cadido.service';
import { Router, ActivatedRoute, RouterLink } from '@angular/router';
import { InstrumentosNavComponent } from '../../../components/instrumentos-nav/instrumentos-nav';
import { FormBuilder, FormGroup, FormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../../services/auth.service';

type DrawerMode = 'serie-new' | 'serie-edit' | 'subserie-new' | 'subserie-edit' | 'seccion-edit';

@Component({
  selector: 'app-detalle',
  imports: [FormsModule, RouterLink, InstrumentosNavComponent],
  templateUrl: './detalle.html',
  styleUrl: './detalle.css',
})
export class Detalle implements OnInit{
  cargando = signal(true);
  error = signal('');
  cadido = signal<detalle[]>([]);
  id:any;
  idSerie: any;
  idSubserie: any;
  tipo: any;

  busqueda = signal('');
  seccionesColapsadas = signal<Set<number>>(new Set());

  cadidoFiltrado = computed(() => {
    // Sin distinguir acentos ni mayúsculas: "nomina" encuentra "Nómina".
    const plano = (t: string | null | undefined) =>
      (t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const q = plano(this.busqueda().trim());
    const data = this.cadido();
    if (!q) return data;

    const coincide = (codigo: string | null | undefined, nombre: string | null | undefined) =>
      plano(codigo).includes(q) || plano(nombre).includes(q);

    return data
      .map((sec) => {
        if (coincide(sec.codigo, sec.seccion)) return sec;
        const series = sec.series
          .map((ser) => {
            if (coincide(ser.codigo, ser.serie)) return ser;
            const subSeries = ser.subSeries
              .map((sub) => {
                if (coincide(sub.codigo, sub.subserie)) return sub;
                const subsubSeries = sub.subsubSeries.filter((sss) => coincide(sss.codigo, sss.subsubserie));
                return subsubSeries.length ? { ...sub, subsubSeries } : null;
              })
              .filter((s): s is subseriesI => s !== null);
            return subSeries.length ? { ...ser, subSeries } : null;
          })
          .filter((s): s is serieI => s !== null);
        return series.length ? { ...sec, series } : null;
      })
      .filter((s): s is detalle => s !== null);
  });

  toggleSeccion(id: number) {
    const set = new Set(this.seccionesColapsadas());
    if (set.has(id)) set.delete(id); else set.add(id);
    this.seccionesColapsadas.set(set);
  }
  // Al buscar se muestran abiertas las secciones con coincidencias.
  estaColapsada(id: number) { return !this.busqueda().trim() && this.seccionesColapsadas().has(id); }

  subfondo = signal<CadidoInt | null>(null);
  totales = computed(() => {
    const secs = this.cadido();
    const series = secs.flatMap((s) => s.series);
    const subs = series.flatMap((s) => s.subSeries ?? []);
    const esConservacion = (x: { destino?: { valor?: string } | null }) => (x.destino?.valor ?? '').toLowerCase().startsWith('conserv');
    return {
      secciones: secs.length,
      series: series.length,
      subseries: subs.length,
      conservacion: [...series, ...subs].filter(esConservacion).length,
    };
  });
  expandirTodo() { this.seccionesColapsadas.set(new Set()); }
  colapsarTodo() { this.seccionesColapsadas.set(new Set(this.cadido().map((s) => s.id))); }

  drawerOpen = signal(false);
  drawerMode = signal<DrawerMode>('serie-new');
  guardando = signal(false);
  cargandoSerie = signal(false);
  serieContextId = signal<number | null>(null);
  formSerie: FormSerie = {
    codigo: '',
    serie: '',
    subserie: null,
    subsubserie: null,
    anio_tramite: 0,
    anios_consentracion: 0,
    total_anios: 0,
    valoresSeleccionados: [] as number[],
    destino: null,
    id_destino: 0,
    id_tecnica: null,
  };

  cerrarDrawer() { this.drawerOpen.set(false); }
  valoresArray: { id: number | string; name: string}[] = [];
  destinosArray: { id: number | string; name: string}[] = [];
  tecnicasArray: { id: number | string; name: string}[] = [];

  historialOpen = signal(false);
  historialCargando = signal(false);
  historialItems = signal<BitacoraItem[]>([]);

  private get rfc() { return this.auth.userRfc(); }

  constructor(
    private cadidoserv: CadidoSevice,
    private router: Router,
    private  aRouter: ActivatedRoute,
    private fb: FormBuilder,
    private auth: AuthService,
  ) {
    this.id = aRouter.snapshot.paramMap.get('id');
  }

   ngOnInit(){
      if(this.id != null){
        this.cadidoserv.getsubfondos().subscribe({
          next: (lista) => this.subfondo.set(lista.find((s) => String(s.id) === String(this.id)) ?? null),
        });
        this.getcadido();
      }
  }

  // Secciones sustantivas (1S, 2S…) primero y luego las comunes (1C, 2C…); series por código natural.
  private ordenar(data: detalle[]): detalle[] {
    const clave = (codigo: string | null | undefined) => {
      const m = /(\d+)\s*([A-Za-z]*)$/.exec((codigo ?? '').split('/').pop() ?? '');
      return { tipo: (m?.[2] ?? '').toUpperCase() === 'S' ? 0 : 1, num: m ? Number(m[1]) : Number.MAX_SAFE_INTEGER };
    };
    const natural = (a?: string | null, b?: string | null) =>
      (a ?? '').localeCompare(b ?? '', 'es', { numeric: true });
    return [...data]
      .sort((a, b) => {
        const x = clave(a.codigo), y = clave(b.codigo);
        return x.tipo - y.tipo || x.num - y.num;
      })
      .map((sec) => ({ ...sec, series: [...(sec.series ?? [])].sort((a, b) => natural(a.codigo, b.codigo)) }));
  }

  getcadido(){
    this.cadidoserv.getcadido(this.id).subscribe({
      next: (data) => {
        const primeraVez = this.cadido().length === 0;
        data = this.ordenar(data);
        this.cadido.set(data);
        // La primera vez solo se abre la primera sección: el catálogo completo es muy largo.
        if (primeraVez) this.seccionesColapsadas.set(new Set(data.slice(1).map((s) => s.id)));
        this.cargando.set(false);
      },
      error: (err) => {
        this.error.set('No se pudo conectar con el servidor. Verifica que el backend esté corriendo.');
        this.cargando.set(false);
        console.error(err);
      },
    });
  }

  editSerie(id: number, tipo: number) {
    this.tipo = tipo;
    this.idSerie = id;

    this.serieContextId.set(null);
    this.drawerMode.set('serie-new');
    this.cargandoSerie.set(true);
    this.drawerOpen.set(true);

    this.cadidoserv.getserie(id, tipo).subscribe({
      next: (data: resultado) => {
        const registro = data.series as any;
        this.formSerie = {
          codigo: registro.codigo,
          serie: tipo === 1 ? registro.serie : null,
          subserie: tipo === 2 ? registro.subserie : null,
          subsubserie: tipo === 3 ? registro.subsubserie : null,
          anio_tramite: registro.anio_tramite,
          anios_consentracion: registro.anios_consentracion,
          total_anios: registro.total_anios,
          valoresSeleccionados: (registro.valores ?? []).map((v: valoresI) => v.id_valor),
          destino: registro.destino,
          id_destino: registro.id_destino,
          id_tecnica: registro.id_tecnica,
        };
        this.valoresArray = [
          { id: '', name: '--Seleccione una opción--' },
          ...data.valoresS.map((item: { id: number; valor: string}) => ({
            id: item.id,
            name: item.valor
          }))
        ];
          this.destinosArray = [
          { id: '', name: '--Seleccione una opción--' },
          ...data.destinosS.map((item: { id: number; valor: string}) => ({
            id: item.id,
            name: item.valor
          }))
        ];
          this.tecnicasArray = [
          { id: '', name: '--Seleccione una opción--' },
          ...data.tecnicasS.map((item: { id: number; valor: string}) => ({
            id: item.id,
            name: item.valor
          }))
        ];
        this.cargandoSerie.set(false);
      },
        error: (err) => {
          this.error.set('No se pudo conectar con el servidor. Verifica que el backend esté corriendo.');
          this.cargandoSerie.set(false);
          this.drawerOpen.set(false);
          console.error(err);
        },
    })
  }

  actualizarTotal() {
    const at = Number(this.formSerie.anio_tramite) || 0;
    const ac = Number(this.formSerie.anios_consentracion) || 0;
    this.formSerie.total_anios = at + ac;
  }

  guardar(){
    this.guardando.set(true);
    const payload = { ...this.formSerie, tipo: this.tipo, rfc: this.rfc };
    this.cadidoserv.update(this.idSerie, payload).subscribe({
      next: () => {
        this.guardando.set(false);
        this.drawerOpen.set(false);
        this.getcadido();
      },
        error: (err) => {
          this.guardando.set(false);
          alert('Error al guardar. Intenta de nuevo.');
          console.error(err);
        },
      });
    }

    get mostrarValoresPrimarios(): boolean {
      return this.tipo !== 3;
    }

    verHistorial(id: number, tipo: number) {
      this.historialOpen.set(true);
      this.historialCargando.set(true);
      this.historialItems.set([]);
      this.cadidoserv.getBitacora(tipo, id).subscribe({
        next: (data) => {
          this.historialItems.set(data);
          this.historialCargando.set(false);
        },
        error: (err) => {
          this.historialCargando.set(false);
          console.error(err);
        },
      });
    }

    cerrarHistorial() { this.historialOpen.set(false); }

}
