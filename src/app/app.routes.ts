import { Routes } from '@angular/router';
import { authGuard } from './guards/auth.guard';
import { adminGuard } from './guards/admin.guard';


export const routes: Routes = [
  { path: '', redirectTo: '/login', pathMatch: 'full' },

  {
    path: 'login',
    loadComponent: () => import('./auth/login/login').then(m => m.LoginComponent)
  },

  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/main-layout/main-layout').then(m => m.MainLayoutComponent),
    children: [
      { path: '', redirectTo: 'home', pathMatch: 'full' },
      {
        path: 'home',
        loadComponent: () => import('./pages/dashboard/dashboard').then(m => m.DashboardComponent)
      },

      /* ── Archivo de Trámite ── */
      {
        path: 'tramite/inventario',
        loadComponent: () => import('./pages/tramite-inventario/tramite-inventario').then(m => m.TramiteInventarioComponent)
      },
      {
        path: 'tramite/expedientes',
        loadComponent: () => import('./pages/tramite-expedientes/tramite-expedientes').then(m => m.TramiteExpedientesComponent),
        data: { tipo: 'activos' }
      },
      {
        path: 'tramite/expedientes-cerrados',
        loadComponent: () => import('./pages/tramite-expedientes/tramite-expedientes').then(m => m.TramiteExpedientesComponent),
        data: { tipo: 'cerrados' }
      },
      {
        path: 'tramite/expedientes/serie/:id',
        loadComponent: () => import('./pages/tramite-expedientes/tramite-expedientes').then(m => m.TramiteExpedientesComponent),
        data: { tipo: 'serie' }
      },
      {
        path: 'tramite/expedientes/subserie/:id',
        loadComponent: () => import('./pages/tramite-expedientes/tramite-expedientes').then(m => m.TramiteExpedientesComponent),
        data: { tipo: 'subserie' }
      },
      { path: 'tramite/nuevo-expediente', loadComponent: () => import('./pages/tramite-nuevo-expediente/tramite-nuevo-expediente').then(m => m.TramiteNuevoExpedienteComponent) },
      // «Consultas y préstamos» del RAT es la solicitud de consulta a Concentración.
      { path: 'tramite/prestamos', redirectTo: 'tramite/consulta-expedientes', pathMatch: 'full' },
      { path: 'instrumentos/consulta', loadComponent: () => import('./pages/instrumentos-consulta/instrumentos-consulta').then(m => m.InstrumentosConsultaComponent) },
      {
        path: 'tramite/transferencias',
        loadComponent: () => import('./pages/tramite-transferencias/tramite-transferencias').then(m => m.TramiteTransferenciasComponent)
      },
      { path: 'tramite/expediente/:id',   loadComponent: () => import('./pages/tramite-expediente-detalle/tramite-expediente-detalle').then(m => m.TramiteExpedienteDetalleComponent) },
      {
        path: 'tramite/consulta-expedientes',
        loadComponent: () => import('./pages/tramite-consulta-expedientes/tramite-consulta-expedientes').then(m => m.TramiteConsultaExpedientesComponent)
      },

      /* ── Archivo de Concentración ── */
      {
        path: 'concentracion/expedientes',
        loadComponent: () => import('./pages/concentracion-transferencias/concentracion-transferencias').then(m => m.ConcentracionTransferenciasComponent),
        data: { vista: 'expedientes' }
      },
      { path: 'concentracion/prestamos', loadComponent: () => import('./pages/concentracion-prestamos/concentracion-prestamos').then(m => m.ConcentracionPrestamosComponent) },
      { path: 'concentracion/baja',          loadComponent: () => import('./pages/concentracion-inventarios/concentracion-inventarios').then(m => m.ConcentracionInventariosComponent) },
      { path: 'concentracion/inventarios',   loadComponent: () => import('./pages/concentracion-inventarios/concentracion-inventarios').then(m => m.ConcentracionInventariosComponent) },
      {
        path: 'concentracion/transferencias',
        loadComponent: () => import('./pages/concentracion-transferencias/concentracion-transferencias').then(m => m.ConcentracionTransferenciasComponent),
        data: { vista: 'todas' }
      },
      {
        path: 'concentracion/consultas',
        loadComponent: () => import('./pages/concentracion-consultas/concentracion-consultas').then(m => m.ConcentracionConsultasComponent)
      },

      /* ── Archivo Histórico ── */
      { path: 'historico/fondos', loadComponent: () => import('./pages/historico/historico').then(m => m.HistoricoComponent), data: { vista: 'fondos' } },
      { path: 'historico/consulta', loadComponent: () => import('./pages/historico/historico').then(m => m.HistoricoComponent), data: { vista: 'consulta' } },
      { path: 'historico/digitalizacion', loadComponent: () => import('./pages/historico/historico').then(m => m.HistoricoComponent), data: { vista: 'digitalizacion' } },
      { path: 'historico/conservacion', loadComponent: () => import('./pages/historico/historico').then(m => m.HistoricoComponent), data: { vista: 'conservacion' } },

      /* ── Administración ── */
      { path: 'admin/estructura', canActivate: [adminGuard], loadComponent: () => import('./pages/admin-estructura/admin-estructura').then(m => m.AdminEstructuraComponent) },
      { path: 'admin/avisos', loadComponent: () => import('./pages/admin-avisos/admin-avisos').then(m => m.AdminAvisosComponent) },
      { path: 'admin/instrumentos/cgca', loadComponent: () => import('./pages/cgca-subfondo/cgca-subfondo').then(m => m.CgcaSubfondoComponent) },
      { path: 'admin/responsables/directorio', loadComponent: () => import('./pages/responsables/responsables').then(m => m.ResponsablesComponent) },
      { path: 'admin/instrumentos/cgca/subfondo/:id', loadComponent: () => import('./pages/seccion-subfondo/seccion-subfondo').then(m => m.SeccionSubfondoComponent) },
      { path: 'admin/instrumentos/cgca/subfondo/:subfondoId/seccion/:id', loadComponent: () => import('./pages/seccion-detalle/seccion-detalle').then(m => m.SeccionDetalleComponent) },
      { path: 'admin/usuarios',     loadComponent: () => import('./pages/admin-usuarios/admin-usuarios').then(m => m.AdminUsuariosComponent) },
      { path: 'admin/catalogos', canActivate: [adminGuard], loadComponent: () => import('./pages/admin-catalogos/admin-catalogos').then(m => m.AdminCatalogosComponent) },
      { path: 'admin/series', canActivate: [adminGuard], loadComponent: () => import('./pages/admin-series/admin-series').then(m => m.AdminSeriesComponent) },
      { path: 'admin/configuracion', canActivate: [adminGuard], loadComponent: () => import('./pages/admin-configuracion/admin-configuracion').then(m => m.AdminConfiguracionComponent) },
      { path: 'admin/instrumentos/fichas', loadComponent: () => import('./pages/cgca-subfondo/cgca-subfondo').then(m => m.CgcaSubfondoComponent), data: { tab: 'fichas' } },
      { path: 'control/cadido', loadComponent: () => import('./pages/cadido/cadido').then(m => m.Cadido) },
      { path: 'control/cadido/detalle/:id', loadComponent: () => import('./pages/cadido/detalle/detalle').then(m => m.Detalle)},

      //clasificacion archivistica 
      { path: 'clasificacion/consulta', loadComponent: () => import('./pages/clasificacion/clasificacion').then(m => m.Clasificacion)},
      { path: 'clasificacion/solicitud', loadComponent: () => import('./pages/clasificacion/solicitud/solicitud').then(m => m.Solicitud)},
      { path: 'admin/responsables/solicitudes', loadComponent: () => import('./pages/solicitudes/solicitudes').then(m => m.Solicitudes)},
      { path: 'admin/responsables/solicitudes/detalle/:id', loadComponent: () => import('./pages/solicitudes/detalle/detalle').then(m => m.Detalle)},
      /* ── Herramientas ── */
      { path: 'tickets', loadComponent: () => import('./pages/tickets/tickets').then(m => m.TicketsComponent) },
      { path: 'tickets/admin', canActivate: [adminGuard], loadComponent: () => import('./pages/tickets/admin/admin').then(m => m.TicketsAdminComponent) },
      { path: 'tickets/detalle/:id', loadComponent: () => import('./pages/tickets/detalle/detalle').then(m => m.TicketDetalleComponent) },
      { path: 'reportes', loadComponent: () => import('./pages/reportes/reportes').then(m => m.ReportesComponent) },
      { path: 'manual', loadComponent: () => import('./pages/manual/manual').then(m => m.ManualComponent) },
      { path: 'ayuda', redirectTo: 'manual', pathMatch: 'full' },
    ]
  },

  { path: '**', redirectTo: '/login' }
];
