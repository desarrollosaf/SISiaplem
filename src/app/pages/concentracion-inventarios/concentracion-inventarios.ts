import { Component, inject } from '@angular/core';
import { ConcentracionService } from '../../services/concentracion.service';
import { AuthService } from '../../services/auth.service';
import { ArchivosService } from '../../services/archivos.service';

@Component({
  selector: 'app-concentracion-inventarios',
  imports: [],
  templateUrl: './concentracion-inventarios.html',
  styleUrl: './concentracion-inventarios.css',
})
export class ConcentracionInventariosComponent {
  protected archivos = inject(ArchivosService);
  constructor(private concentracion: ConcentracionService, private auth: AuthService) {}

  descargarBajaDocumental() {
    this.archivos.abrir(this.concentracion.getBajaDocumentalUrl(this.auth.userRfc()));
  }

  descargarInventarioGeneral() {
    this.archivos.abrir(this.concentracion.getInventarioGeneralUrl(this.auth.userRfc()));
  }

  descargarTransferenciaSecundaria() {
    this.archivos.abrir(this.concentracion.getTransferenciaSecundariaUrl(this.auth.userRfc()));
  }

  descargarCalendarioCaducidades() {
    this.archivos.abrir(this.concentracion.getCalendarioCaducidadesUrl(this.auth.userRfc()));
  }
}
