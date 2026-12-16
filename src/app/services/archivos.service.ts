import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

/** Abre en otra pestaña los archivos del backend, que exigen la sesión del usuario. */
@Injectable({ providedIn: 'root' })
export class ArchivosService {
  private http = inject(HttpClient);

  abrir(url: string) {
    // La pestaña se abre dentro del clic; si se abriera al llegar el archivo, el navegador la bloquearía.
    const pestana = window.open('', '_blank');
    this.http.get(url, { responseType: 'blob' }).subscribe({
      next: (blob) => {
        const local = URL.createObjectURL(blob);
        if (pestana) pestana.location.href = local;
        else window.open(local, '_blank');
      },
      error: (e: HttpErrorResponse) => {
        pestana?.close();
        // Con 401 el interceptor ya lleva al inicio de sesión.
        if (e.status !== 401) alert('No se pudo abrir el documento. Intenta de nuevo.');
      },
    });
  }
}
