/** Menú lateral. Cada sección se muestra solo a quien tenga alguno de sus roles (ADMIM ve todas). */
export interface MenuHoja {
  etiqueta: string;
  ruta: string;
  icono?: string;
}

export interface MenuGrupo {
  etiqueta: string;
  icono: string;
  hijos: MenuHoja[];
}

export type MenuEntrada = (MenuHoja & { icono: string }) | MenuGrupo;

export interface MenuSeccion {
  titulo?: string;
  roles?: string[];
  entradas: MenuEntrada[];
}

export const esGrupo = (e: MenuEntrada): e is MenuGrupo => 'hijos' in e;

export const MENU: MenuSeccion[] = [
  {
    entradas: [{ etiqueta: 'Inicio', ruta: '/home', icono: 'bi-house' }],
  },
  {
    titulo: 'Archivo de Trámite',
    roles: ['RAT'],
    entradas: [
      {
        etiqueta: 'Expedientes',
        icono: 'bi-folder2-open',
        hijos: [
          { etiqueta: 'Guía de Archivos', ruta: '/tramite/inventario' },
          { etiqueta: 'Expedientes Abiertos', ruta: '/tramite/expedientes' },
          { etiqueta: 'Expedientes Cerrados', ruta: '/tramite/expedientes-cerrados' },
        ],
      },
      {
        etiqueta: 'Elaboración de inventarios',
        icono: 'bi-list-check',
        hijos: [
          { etiqueta: 'Inventario de archivo de trámite', ruta: '/tramite/inventario' },
          { etiqueta: 'Inventario de transferencia', ruta: '/tramite/transferencias' },
          { etiqueta: 'Inventario de baja documental', ruta: '/tramite/inventario' },
        ],
      },
      {
        etiqueta: 'Clasificación archivística',
        icono: 'bi-diagram-3',
        hijos: [
          { etiqueta: 'Consultar series/subseries', ruta: '/clasificacion/consulta' },
          { etiqueta: 'Solicitar adición/cancelación', ruta: '/clasificacion/solicitud' },
        ],
      },
      { etiqueta: 'Solicitud transferencia primaria', ruta: '/tramite/transferencias', icono: 'bi-truck' },
      { etiqueta: 'Generar guía simple', ruta: '/tramite/prestamos', icono: 'bi-file-text' },
    ],
  },
  {
    titulo: 'Archivo de Concentración',
    roles: ['RAT'],
    entradas: [
      { etiqueta: 'Solicitar consulta de expedientes', ruta: '/tramite/consulta-expedientes', icono: 'bi-search' },
    ],
  },
  {
    titulo: 'Archivo Histórico',
    roles: ['RAT'],
    entradas: [{ etiqueta: 'Solicitar consulta de expedientes', ruta: '/tramite/transferencias', icono: 'bi-search' }],
  },
  {
    titulo: 'Archivo de Concentración',
    roles: ['RAC'],
    entradas: [
      { etiqueta: 'Expedientes Recibidos', ruta: '/concentracion/expedientes', icono: 'bi-inbox' },
      { etiqueta: 'Préstamos', ruta: '/concentracion/prestamos', icono: 'bi-hand-index-thumb' },
      { etiqueta: 'Baja Documental', ruta: '/concentracion/baja', icono: 'bi-trash3' },
      {
        etiqueta: 'Elaboración de inventarios',
        icono: 'bi-list-check',
        hijos: [
          { etiqueta: 'Inventario general de Archivo de Concentración', ruta: '/concentracion/inventarios' },
          { etiqueta: 'Inventario de transferencia secundaria', ruta: '/concentracion/inventarios' },
          { etiqueta: 'Calendario de caducidades', ruta: '/concentracion/inventarios' },
        ],
      },
      { etiqueta: 'Transferencia Primaria', ruta: '/concentracion/transferencias', icono: 'bi-send' },
      { etiqueta: 'Solicitudes de Consulta', ruta: '/concentracion/consultas', icono: 'bi-search' },
    ],
  },
  {
    titulo: 'Archivo Histórico',
    roles: ['RAH'],
    entradas: [
      { etiqueta: 'Fondo Documental', ruta: '/historico/fondos', icono: 'bi-collection' },
      { etiqueta: 'Consulta Pública', ruta: '/historico/consulta', icono: 'bi-eye' },
      { etiqueta: 'Digitalización', ruta: '/historico/digitalizacion', icono: 'bi-camera' },
      { etiqueta: 'Conservación', ruta: '/historico/conservacion', icono: 'bi-shield-check' },
    ],
  },
  {
    titulo: 'Administración',
    roles: ['ADMIM'],
    entradas: [
      { etiqueta: 'Estructura orgánica', ruta: '/admin/estructura', icono: 'bi-diagram-3' },
      {
        etiqueta: 'Instrumentos de control',
        icono: 'bi-journal-bookmark',
        hijos: [
          { etiqueta: 'CGCA', ruta: '/admin/instrumentos/cgca' },
          { etiqueta: 'CADIDO', ruta: '/control/cadido' },
          { etiqueta: 'Fichas Técnicas de Valoración', ruta: '/admin/intrumentos/CGCA' },
        ],
      },
      {
        etiqueta: 'Instrumentos de consulta',
        icono: 'bi-binoculars',
        hijos: [
          { etiqueta: 'Inventarios', ruta: '/admin/intrumentos/CGCA' },
          { etiqueta: 'Guía simple de archivos', ruta: '/admin/intrumentos/CGCA' },
        ],
      },
      {
        etiqueta: 'Responsables de archivo',
        icono: 'bi-person-badge',
        hijos: [
          { etiqueta: 'Directorio S.I.A.', ruta: '/admin/responsables/directorio' },
          { etiqueta: 'Solicitudes adición / cancelación', ruta: '/admin/responsables/solicitudes' },
        ],
      },
      {
        etiqueta: 'Formatos',
        icono: 'bi-file-earmark-text',
        hijos: [
          { etiqueta: 'Consultar formatos utilizados', ruta: '/admin/intrumentos/CGCA' },
          { etiqueta: 'Editar formato', ruta: '/admin/intrumentos/CGCA' },
          { etiqueta: 'Generar nuevo formato', ruta: '/admin/intrumentos/CGCA' },
        ],
      },
      { etiqueta: 'Avisos', ruta: '/admin/avisos', icono: 'bi-megaphone' },
      { etiqueta: 'Usuarios y Roles', ruta: '/admin/usuarios', icono: 'bi-people' },
      { etiqueta: 'Configuración', ruta: '/admin/configuracion', icono: 'bi-sliders' },
    ],
  },
  {
    titulo: 'Herramientas',
    entradas: [
      // Asesoría técnica, baja documental, transferencia primaria y préstamo/consulta se piden aquí.
      { etiqueta: 'Solicitud asesoría técnica', ruta: '/tickets', icono: 'bi-headset' },
      { etiqueta: 'Manual de usuario', ruta: '/manual', icono: 'bi-book' },
    ],
  },
];
