import { Component, OnInit, computed, signal } from '@angular/core';
import { Router } from '@angular/router';
import { CadidoSevice, CadidoInt, SubfondoItem } from '../../services/cadido.service';
import { FormsModule } from '@angular/forms';
import { InstrumentosNavComponent } from '../../components/instrumentos-nav/instrumentos-nav';
import { normaliza } from '../../services/panel.service';
@Component({
  selector: 'app-cadido',
  imports: [FormsModule, InstrumentosNavComponent],
  templateUrl: './cadido.html',
  styleUrl: './cadido.css',
})
export class Cadido implements OnInit {
  cargando = signal(true);
  error = signal('');
  subfondos = signal<CadidoInt[]>([]);
  busqueda = signal('');
  filtrados = computed(() => {
    const q = normaliza(this.busqueda().trim());
    return this.subfondos().filter((s) => !q || normaliza(`${s.codigo} ${s.subfondo} ${s.nombre_completo}`).includes(q));
  });
  constructor(
    private cadidoserv: CadidoSevice,     
    private router: Router,
  ) {}

   ngOnInit() {
    this.cadidoserv.getsubfondos().subscribe({
      next: (data) => {
        this.subfondos.set(data);
        this.cargando.set(false);
      },
      error: (err) => {
        this.error.set('No se pudo cargar el CADIDO. Intenta de nuevo.');
        this.cargando.set(false);
        console.error(err);
      },
    });
  }

  abrirDetalle(item: CadidoInt) {
      this.router.navigate(['/control/cadido/detalle', item.id]);
    }
}
