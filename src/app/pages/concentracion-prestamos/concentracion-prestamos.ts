import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ConsultasService, SolicitudConsulta, SolicitudConsultaDetalle } from '../../services/consultas.service';
import { GuiaService } from '../../services/guia.service';
import { normaliza } from '../../services/panel.service';
import { ArchivosService } from '../../services/archivos.service';

type Filtro = 'vigentes' | 'porVencer' | 'vencidos' | 'todos';

interface Prestamo extends SolicitudConsulta {
  dias: number | null;
  situacion: 'vigente' | 'porVencer' | 'vencido';
}

const DIAS_AVISO = 7;

@Component({
  selector: 'app-concentracion-prestamos',
  imports: [RouterLink, FormsModule, DatePipe],
  templateUrl: './concentracion-prestamos.html',
  styleUrl: './concentracion-prestamos.css',
})
export class ConcentracionPrestamosComponent implements OnInit {
  protected archivos = inject(ArchivosService);
  private consultas = inject(ConsultasService);
  private guia = inject(GuiaService);

  cargando = signal(true);
  error = signal('');
  prestamos = signal<Prestamo[]>([]);
  pendientes = signal(0);
  filtro = signal<Filtro>('vigentes');
  busqueda = signal('');

  abierto = signal<number | null>(null);
  detalles = signal<Record<number, SolicitudConsultaDetalle>>({});

  cuenta = computed(() => {
    const p = this.prestamos();
    return {
      vigentes: p.filter((x) => x.situacion !== 'vencido').length,
      porVencer: p.filter((x) => x.situacion === 'porVencer').length,
      vencidos: p.filter((x) => x.situacion === 'vencido').length,
      todos: p.length,
    };
  });

  lista = computed(() => {
    const f = this.filtro();
    const q = normaliza(this.busqueda().trim());
    return this.prestamos()
      .filter((p) => f === 'todos' || (f === 'vigentes' ? p.situacion !== 'vencido' : f === 'porVencer' ? p.situacion === 'porVencer' : p.situacion === 'vencido'))
      .filter((p) => !q || normaliza(`${p.nombre_solicita} ${p.rfc_solicita} ${p.id}`).includes(q))
      .sort((a, b) => (a.dias ?? -99999) - (b.dias ?? -99999));
  });

  ngOnInit() {
    forkJoin({ aut: this.consultas.getAutorizadas(), pen: this.consultas.getPendientes() }).subscribe({
      next: ({ aut, pen }) => {
        const hoy = new Date(new Date().toISOString().slice(0, 10)).getTime();
        this.prestamos.set(
          aut.map((s) => {
            const dias = s.fecha_limite ? Math.round((new Date(s.fecha_limite.slice(0, 10)).getTime() - hoy) / 86400000) : null;
            const situacion: Prestamo['situacion'] = dias == null || dias < 0 ? 'vencido' : dias <= DIAS_AVISO ? 'porVencer' : 'vigente';
            return { ...s, dias, situacion };
          }),
        );
        this.pendientes.set(pen.length);
        if (!this.cuenta().vigentes && this.cuenta().vencidos) this.filtro.set('vencidos');
        this.cargando.set(false);
      },
      error: () => { this.error.set('No se pudieron cargar los préstamos. Intenta de nuevo.'); this.cargando.set(false); },
    });
  }

  alternar(id: number) {
    if (this.abierto() === id) { this.abierto.set(null); return; }
    this.abierto.set(id);
    if (!this.detalles()[id]) {
      this.consultas.getDetalle(id).subscribe({ next: (d) => this.detalles.update((m) => ({ ...m, [id]: d })) });
    }
  }

  plazo(p: Prestamo): string {
    if (p.dias == null) return 'Sin fecha límite';
    if (p.dias < 0) return `Venció hace ${-p.dias} día${p.dias === -1 ? '' : 's'}`;
    if (p.dias === 0) return 'Vence hoy';
    return `Quedan ${p.dias} día${p.dias === 1 ? '' : 's'}`;
  }

  indice(id: number, tipo: 'fisico' | 'electronico') {
    this.archivos.abrir(this.guia.getIndiceUrl(id, tipo));
  }
}
