import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { normaliza } from '../../services/panel.service';

interface Tema {
  titulo: string;
  resumen: string;
  pasos: string[];
  ruta?: string;
  accion?: string;
}

interface Capitulo {
  clave: string;
  titulo: string;
  icono: string;
  roles?: string[];
  intro: string;
  temas: Tema[];
}

const CAPITULOS: Capitulo[] = [
  {
    clave: 'inicio',
    titulo: 'Primeros pasos',
    icono: 'bi-compass',
    intro: 'Lo básico para moverte por el sistema.',
    temas: [
      {
        titulo: 'Cómo está organizado el sistema',
        resumen: 'El menú sigue el ciclo de vida de los documentos.',
        pasos: [
          'Archivo de Trámite: donde cada unidad administrativa abre, integra y cierra sus expedientes.',
          'Archivo de Concentración: recibe los expedientes cerrados que cumplieron su plazo en trámite y los resguarda.',
          'Archivo Histórico: reúne los expedientes cuyo destino final es la conservación permanente.',
          'Solo ves las secciones que corresponden a tu perfil (RAT, RAC, RAH o Administración).',
        ],
      },
      {
        titulo: 'El menú lateral y el buscador',
        resumen: 'Navegación y búsqueda de documentos.',
        pasos: [
          'El botón de la esquina superior izquierda contrae el menú a solo iconos; al pasar por un icono se despliegan sus opciones.',
          'El buscador de la barra superior localiza documentos registrados en el sistema.',
          'En tu avatar (arriba a la derecha) ves tu nombre, RFC, perfiles y la opción de cerrar sesión.',
        ],
      },
      {
        titulo: 'Avisos y pendientes del inicio',
        resumen: 'La pantalla de inicio resume lo que requiere tu atención.',
        pasos: [
          'Las tarjetas superiores muestran cifras reales de tus expedientes y préstamos.',
          'Si tienes expedientes que ya pueden transferirse a Concentración, aparece un aviso con el acceso directo.',
          'Los avisos publicados por la administración se muestran en el panel de la derecha.',
        ],
        ruta: '/home',
        accion: 'Ir al inicio',
      },
    ],
  },
  {
    clave: 'tramite',
    titulo: 'Archivo de Trámite',
    icono: 'bi-folder2-open',
    roles: ['RAT'],
    intro: 'Para responsables de archivo de trámite (RAT).',
    temas: [
      {
        titulo: 'Consultar tu guía de archivos',
        resumen: 'Las series documentales de tus unidades y cuántos expedientes tiene cada una.',
        pasos: [
          'Entra a Expedientes › Guía de Archivos.',
          'Si eres responsable de varias unidades, cada una aparece como un bloque desplegable.',
          'Haz clic en una serie o subserie para ver sus expedientes.',
        ],
        ruta: '/tramite/inventario',
        accion: 'Abrir guía de archivos',
      },
      {
        titulo: 'Crear un expediente',
        resumen: 'Todo expediente nace dentro de una serie o subserie.',
        pasos: [
          'Entra a Expedientes › Nuevo expediente y elige la serie a la que pertenece (puedes buscar por código o nombre).',
          'Escribe el nombre, el año y la clasificación de la información (pública, reservada o confidencial).',
          'Si el expediente lo llevará otra persona, marca «Asignar a otro servidor público» y selecciónala.',
          'Al guardar puedes abrirlo de inmediato para integrar documentos.',
        ],
        ruta: '/tramite/nuevo-expediente',
        accion: 'Crear expediente',
      },
      {
        titulo: 'Integrar documentos y generar índices',
        resumen: 'El detalle del expediente concentra sus documentos físicos y electrónicos.',
        pasos: [
          'Abre el expediente desde Expedientes Abiertos.',
          'Registra los documentos físicos con su folio, fechas, tipo documental y número de fojas.',
          'Los documentos electrónicos turnados al expediente aparecen en su propia pestaña.',
          'Desde el detalle puedes descargar el índice físico y el índice electrónico en PDF.',
        ],
        ruta: '/tramite/expedientes',
        accion: 'Ver expedientes abiertos',
      },
      {
        titulo: 'Cerrar un expediente',
        resumen: 'El cierre fija la fecha a partir de la cual corre su plazo de conservación.',
        pasos: [
          'En Expedientes Abiertos ubica el expediente y usa la acción de cierre.',
          'Confirma el cierre: se registra la fecha del día.',
          'El expediente pasa a Expedientes Cerrados y, al cumplir su plazo en trámite, el inicio te avisará que ya puede transferirse.',
        ],
        ruta: '/tramite/expedientes-cerrados',
        accion: 'Ver expedientes cerrados',
      },
      {
        titulo: 'Solicitar una transferencia primaria',
        resumen: 'Envío de expedientes cerrados al Archivo de Concentración.',
        pasos: [
          'Entra a Solicitud transferencia primaria.',
          'Selecciona los expedientes que ya cumplieron su plazo y envía la solicitud.',
          'El Archivo de Concentración la autoriza o la rechaza indicando el motivo; puedes dar seguimiento en la misma pantalla.',
          'Desde la solicitud puedes descargar el acta y el inventario de transferencia.',
        ],
        ruta: '/tramite/transferencias',
        accion: 'Ir a transferencias',
      },
      {
        titulo: 'Consultar expedientes ya transferidos',
        resumen: 'Préstamo de expedientes que están en Concentración.',
        pasos: [
          'Entra a Solicitar consulta de expedientes.',
          'Elige los expedientes que necesitas y envía la solicitud.',
          'Cuando Concentración la autorice, tendrás acceso hasta la fecha límite que se haya fijado.',
        ],
        ruta: '/tramite/consulta-expedientes',
        accion: 'Solicitar consulta',
      },
      {
        titulo: 'Guía simple e inventarios en PDF',
        resumen: 'Formatos oficiales generados con tu información vigente.',
        pasos: [
          'Entra a Generar guía simple.',
          'Revisa cuántas unidades, series y expedientes se incluirán.',
          'Genera la Guía simple, el Inventario general o la Relación de baja documental.',
        ],
        ruta: '/instrumentos/consulta',
        accion: 'Generar formatos',
      },
      {
        titulo: 'Clasificación archivística',
        resumen: 'Consulta de series y solicitudes de cambio al cuadro.',
        pasos: [
          'En Consultar series/subseries revisas el cuadro de clasificación.',
          'En Solicitar adición/cancelación pides que se agregue o se dé de baja una serie; la administración la resuelve.',
        ],
        ruta: '/clasificacion/consulta',
        accion: 'Consultar series',
      },
    ],
  },
  {
    clave: 'concentracion',
    titulo: 'Archivo de Concentración',
    icono: 'bi-archive',
    roles: ['RAC'],
    intro: 'Para el responsable del Archivo de Concentración (RAC).',
    temas: [
      {
        titulo: 'Revisar y recibir transferencias primarias',
        resumen: 'Entrada de expedientes al Archivo de Concentración.',
        pasos: [
          'Entra a Transferencia Primaria para ver las solicitudes de las unidades.',
          'Autoriza la solicitud o recházala escribiendo el motivo.',
          'Cuando los expedientes lleguen físicamente, registra la recepción.',
          'Los expedientes recibidos quedan listados en Expedientes Recibidos.',
        ],
        ruta: '/concentracion/transferencias',
        accion: 'Ver transferencias',
      },
      {
        titulo: 'Atender solicitudes de consulta',
        resumen: 'Las unidades piden consultar expedientes que ya entregaron.',
        pasos: [
          'Entra a Solicitudes de Consulta.',
          'Al autorizar, fija la fecha límite del préstamo; al rechazar, indica el motivo.',
        ],
        ruta: '/concentracion/consultas',
        accion: 'Ver solicitudes',
      },
      {
        titulo: 'Controlar los préstamos',
        resumen: 'Qué está prestado, a quién y hasta cuándo.',
        pasos: [
          'Entra a Préstamos: las tarjetas separan los vigentes, los que vencen en 7 días o menos y los vencidos.',
          'Abre un préstamo para ver sus expedientes y descargar sus índices.',
          'Al llegar la fecha límite el acceso se cierra automáticamente.',
        ],
        ruta: '/concentracion/prestamos',
        accion: 'Ver préstamos',
      },
      {
        titulo: 'Inventarios, caducidades y baja documental',
        resumen: 'Formatos oficiales del Archivo de Concentración.',
        pasos: [
          'En Elaboración de inventarios generas el Inventario general, el Calendario de caducidades y el Inventario de transferencia secundaria.',
          'En Baja Documental generas el inventario de los expedientes cuyo destino es la eliminación.',
        ],
        ruta: '/concentracion/inventarios',
        accion: 'Ir a inventarios',
      },
    ],
  },
  {
    clave: 'historico',
    titulo: 'Archivo Histórico',
    icono: 'bi-collection',
    roles: ['RAH'],
    intro: 'Para el responsable del Archivo Histórico (RAH).',
    temas: [
      {
        titulo: 'Fondo documental',
        resumen: 'Las series cuyo destino final es la conservación permanente.',
        pasos: [
          'Las series se agrupan por subfondo y sección.',
          'De cada una ves su unidad productora, técnica de selección y años de guarda.',
        ],
        ruta: '/historico/fondos',
        accion: 'Ver fondo documental',
      },
      {
        titulo: 'Consulta de expedientes con valor histórico',
        resumen: 'Dónde está cada expediente de conservación.',
        pasos: [
          'Filtra por serie, por ubicación actual o busca por nombre.',
          'Descarga el índice físico o electrónico del expediente.',
        ],
        ruta: '/historico/consulta',
        accion: 'Consultar',
      },
      {
        titulo: 'Digitalización y conservación',
        resumen: 'Seguimiento previo al ingreso al Histórico.',
        pasos: [
          'Digitalización muestra cuántos documentos de cada expediente ya tienen archivo digital.',
          'Conservación ordena los expedientes por la fecha estimada en que deben ingresar al Histórico.',
        ],
        ruta: '/historico/digitalizacion',
        accion: 'Ver avance',
      },
    ],
  },
  {
    clave: 'admin',
    titulo: 'Administración',
    icono: 'bi-gear',
    roles: ['ADMIM'],
    intro: 'Para quienes administran el sistema.',
    temas: [
      {
        titulo: 'Estructura orgánica',
        resumen: 'Árbol de dependencias, direcciones y departamentos con lo que resguarda cada uno.',
        pasos: [
          'Busca una unidad o marca «Solo con archivo».',
          'Selecciona un departamento para ver sus responsables, series, expedientes, transferencias y consultas.',
        ],
        ruta: '/admin/estructura',
        accion: 'Abrir estructura',
      },
      {
        titulo: 'Instrumentos de control',
        resumen: 'CGCA, CADIDO y fichas de valoración.',
        pasos: [
          'En el CGCA administras subfondos, secciones, series y subseries.',
          'En el CADIDO revisas y ajustas las vigencias y la disposición documental de cada serie.',
          'En Fichas Técnicas de Valoración administras los tipos documentales.',
          'Series documentales te da la vista completa con filtros y exportación a CSV.',
        ],
        ruta: '/admin/instrumentos/cgca',
        accion: 'Abrir CGCA',
      },
      {
        titulo: 'Responsables de archivo y usuarios',
        resumen: 'Quién atiende cada unidad y con qué perfil entra.',
        pasos: [
          'En Directorio S.I.A. registras a los responsables por unidad administrativa.',
          'En Usuarios y Roles asignas los perfiles RAT, RAC, RAH, TITULAR o ADMIM.',
          'En Solicitudes adición / cancelación resuelves los cambios al cuadro que piden las unidades.',
        ],
        ruta: '/admin/responsables/directorio',
        accion: 'Abrir directorio',
      },
      {
        titulo: 'Avisos, catálogos y estado del sistema',
        resumen: 'Comunicación y parámetros.',
        pasos: [
          'Avisos publica comunicados que se muestran en el inicio de todos los usuarios.',
          'Catálogos lista los valores de referencia y en cuántos registros se usa cada uno.',
          'Configuración muestra el estado de las conexiones y las series que requieren revisión.',
        ],
        ruta: '/admin/configuracion',
        accion: 'Ver estado del sistema',
      },
    ],
  },
  {
    clave: 'herramientas',
    titulo: 'Herramientas',
    icono: 'bi-tools',
    intro: 'Disponibles para todos los perfiles.',
    temas: [
      {
        titulo: 'Solicitar asesoría técnica',
        resumen: 'Atención de la Unidad Coordinadora de Archivos.',
        pasos: [
          'Entra a Solicitud asesoría técnica y crea una solicitud.',
          'Elige el procedimiento: asesoría técnica, baja documental, transferencia primaria o préstamo y consulta.',
          'Da seguimiento a su estado e historial desde el detalle de la solicitud.',
        ],
        ruta: '/tickets',
        accion: 'Solicitar asesoría',
      },
      {
        titulo: 'Reportes y estadísticas',
        resumen: 'Cifras de expedientes, transferencias, préstamos y asesorías.',
        pasos: [
          'Los responsables de trámite ven las cifras de sus unidades; Concentración, Histórico y Administración ven las de todo el sistema.',
          'Usa Imprimir para guardar el reporte en PDF desde el navegador.',
        ],
        ruta: '/reportes',
        accion: 'Abrir reportes',
      },
    ],
  },
];

@Component({
  selector: 'app-manual',
  imports: [RouterLink, FormsModule],
  templateUrl: './manual.html',
  styleUrl: './manual.css',
})
export class ManualComponent {
  private auth = inject(AuthService);

  busqueda = signal('');
  todo = signal(false);
  abiertos = signal<Set<string>>(new Set());

  /** Capítulos del perfil del usuario (o todos), filtrados por la búsqueda. */
  capitulos = computed(() => {
    const q = normaliza(this.busqueda().trim());
    return CAPITULOS.filter((c) => this.todo() || !c.roles || this.auth.hasRole(...c.roles))
      .map((c) => ({
        ...c,
        temas: c.temas.filter((t) => !q || normaliza(`${t.titulo} ${t.resumen} ${t.pasos.join(' ')}`).includes(q)),
      }))
      .filter((c) => c.temas.length);
  });

  hayOcultos = computed(() => CAPITULOS.some((c) => c.roles && !this.auth.hasRole(...c.roles)));

  estaAbierto(clave: string) { return !!this.busqueda().trim() || this.abiertos().has(clave); }

  alternar(clave: string) {
    this.abiertos.update((s) => {
      const n = new Set(s);
      n.has(clave) ? n.delete(clave) : n.add(clave);
      return n;
    });
  }

  ir(clave: string) { document.getElementById(`cap-${clave}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  imprimir() { window.print(); }
}
