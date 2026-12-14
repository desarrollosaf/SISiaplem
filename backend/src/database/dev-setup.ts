/**
 * Preparación de la base LOCAL de desarrollo (docker-compose). No se usa en producción.
 *
 *   1. Crea las tablas que falten a partir de los modelos (nunca altera ni borra las existentes).
 *   2. Aplica las migraciones pendientes.
 *   3. Carga un mínimo de datos de prueba si las tablas están vacías.
 *
 * Solo actúa con DEV_DB_SETUP=true, y solo toca la base SAF cuando está en el mismo servidor
 * que la principal (es decir, la base de pruebas del compose y no la SAF real).
 */
import { NestFactory } from '@nestjs/core';
import { getConnectionToken } from '@nestjs/sequelize';
import { ModelStatic, Model, Sequelize } from 'sequelize';
import * as bcrypt from 'bcryptjs';
import { AppModule } from '../app.module';
import { aplicarMigraciones } from './migrate';

const MODEL_TYPE = 'App\\Models\\UsersSaf';

type Fila = Record<string, unknown>;

function tabla(seq: Sequelize, nombre: string): ModelStatic<Model> {
  const modelo = Object.values(seq.models).find((m) => m.getTableName() === nombre);
  if (!modelo) throw new Error(`No hay modelo registrado para la tabla ${nombre}`);
  return modelo;
}

/**
 * Crea las tablas que falten, sin llaves foráneas: los modelos se generaron desde una base
 * heredada y sus tipos no siempre coinciden entre tablas (INT contra BIGINT UNSIGNED), así que
 * MySQL rechazaría las restricciones. Las relaciones siguen funcionando en las consultas.
 */
async function crearTablas(seq: Sequelize) {
  for (const modelo of Object.values(seq.models)) {
    for (const atributo of Object.values(modelo.rawAttributes)) {
      delete atributo.references;
      delete atributo.onDelete;
      delete atributo.onUpdate;
    }
    (modelo as unknown as { refreshAttributes(): void }).refreshAttributes();
  }
  await seq.sync();
}

async function vacia(seq: Sequelize, nombre: string) {
  return (await tabla(seq, nombre).count()) === 0;
}

async function insertar(seq: Sequelize, nombre: string, filas: Fila[]) {
  await tabla(seq, nombre).bulkCreate(filas as never[]);
}

async function sembrarSaf(saf: Sequelize, rfc: string, password: string) {
  if (await vacia(saf, 't_dependencia')) {
    await insertar(saf, 't_dependencia', [
      { id_Dependencia: 1, Nombre: 'SAF', nombre_completo: 'Secretaría de Administración y Finanzas', Estado: 1, orden: 1 },
      { id_Dependencia: 2, Nombre: 'SAP', nombre_completo: 'Secretaría de Asuntos Parlamentarios', Estado: 1, orden: 2 },
      { id_Dependencia: 3, Nombre: 'CONTRALORIA', nombre_completo: 'Contraloría del Poder Legislativo', Estado: 1, orden: 3 },
    ]);
    await insertar(saf, 't_direccion', [
      { id_Direccion: 1, id_Dependencia: 1, Nombre: 'DRM', nombre_completo: 'Dirección de Recursos Materiales', Estado: 1 },
      { id_Direccion: 2, id_Dependencia: 1, Nombre: 'DAP', nombre_completo: 'Dirección de Administración de Personal', Estado: 1 },
      { id_Direccion: 3, id_Dependencia: 2, Nombre: 'DAL', nombre_completo: 'Dirección de Apoyo Legislativo', Estado: 1 },
      { id_Direccion: 4, id_Dependencia: 3, Nombre: 'DAUD', nombre_completo: 'Dirección de Auditoría Interna', Estado: 1 },
    ]);
    await insertar(saf, 't_departamento', [
      { id_Departamento: 1, id_Dependencia: 1, id_Direccion: 1, Nombre: 'ADQ', nombre_completo: 'Departamento de Adquisiciones', Estado: 1 },
      { id_Departamento: 2, id_Dependencia: 1, id_Direccion: 1, Nombre: 'ALM', nombre_completo: 'Departamento de Almacén e Inventarios', Estado: 1 },
      { id_Departamento: 3, id_Dependencia: 1, id_Direccion: 2, Nombre: 'NOM', nombre_completo: 'Departamento de Nóminas', Estado: 1 },
      { id_Departamento: 4, id_Dependencia: 1, id_Direccion: 2, Nombre: 'REL', nombre_completo: 'Departamento de Relaciones Laborales', Estado: 1 },
      { id_Departamento: 5, id_Dependencia: 2, id_Direccion: 3, Nombre: 'DIA', nombre_completo: 'Departamento del Diario de Debates', Estado: 1 },
      { id_Departamento: 6, id_Dependencia: 2, id_Direccion: 3, Nombre: 'COM', nombre_completo: 'Departamento de Apoyo a Comisiones', Estado: 1 },
      { id_Departamento: 7, id_Dependencia: 3, id_Direccion: 4, Nombre: 'AUD', nombre_completo: 'Departamento de Auditoría Financiera', Estado: 1 },
      { id_Departamento: 8, id_Dependencia: 3, id_Direccion: null, Nombre: 'OFP', nombre_completo: 'Oficialía de Partes de la Contraloría', Estado: 1 },
    ]);
  }

  const usuarios = tabla(saf, 'users_safs');
  if (!(await usuarios.findOne({ where: { rfc } }))) {
    await insertar(saf, 's_usuario', [
      {
        N_Usuario: rfc, Nombre: 'Administrador', A_Paterno: 'De', A_Materno: 'Pruebas',
        id_Dependencia: 1, id_Direccion: 1, id_Departamento: 1, Estado: 1,
        Puesto: 'Administrador del sistema', n_reloj: '0', sindicalizado: 'N',
      },
    ]);
    await usuarios.create({
      name: 'Administrador de Pruebas',
      email: 'admin@local.test',
      rfc,
      password: await bcrypt.hash(password, 10),
      cambio_contrasena: 1,
    } as never);
    console.log(`👤 Usuario de prueba creado: RFC ${rfc} (contraseña: DEV_ADMIN_PASSWORD de backend/.env)`);
  }
  const usuario = await usuarios.findOne({ where: { rfc } });
  return Number(usuario!.get('id'));
}

async function sembrarPrincipal(main: Sequelize, adminId: number | null, rfc: string) {
  if (await vacia(main, 'roles')) {
    await insertar(main, 'roles', ['RAT', 'RAC', 'RAH', 'ADMIM'].map((name) => ({ name, guard_name: 'web' })));
  }
  if (adminId != null) {
    const rol = await tabla(main, 'roles').findOne({ where: { name: 'ADMIM' } });
    await tabla(main, 'model_has_roles').findOrCreate({
      where: { role_id: rol!.get('id'), model_type: MODEL_TYPE, model_id: adminId } as never,
    });
  }

  if (await vacia(main, 'estatuses')) {
    await insertar(main, 'estatuses', ['Pendiente', 'En revisión', 'Aprobada', 'Rechazada'].map((status, i) => ({ id: i + 1, status })));
  }
  if (await vacia(main, 'tipos_usuarios')) {
    await insertar(main, 'tipos_usuarios', [
      { id: 1, tipo: 'Responsable de Archivo de Trámite' },
      { id: 2, tipo: 'Responsable de Archivo de Concentración' },
      { id: 3, tipo: 'Responsable de Archivo Histórico' },
    ]);
  }
  if (await vacia(main, 'tipo_seccions')) {
    await insertar(main, 'tipo_seccions', [{ id: 1, valor: 'Común' }, { id: 2, valor: 'Sustantiva' }]);
  }
  if (await vacia(main, 'tipo_docs')) {
    await insertar(main, 'tipo_docs', ['Oficio', 'Memorándum', 'Acta', 'Contrato', 'Factura'].map((tipo_doc) => ({ tipo_doc, status: 1 })));
  }

  if (await vacia(main, 'responsables_archivos')) {
    // rfc_responsable admite 10 caracteres (RFC sin homoclave).
    await insertar(main, 'responsables_archivos', [
      { tipo_id: 1, rfc_responsable: rfc, id_Departamento: 1, status: true, email: 'admin@local.test', ext: '1001' },
      { tipo_id: 1, rfc_responsable: rfc, id_Departamento: 3, status: true, email: 'admin@local.test', ext: '1001' },
    ]);
  }

  if (!(await vacia(main, 'subfondo'))) return;

  // Cuadro de clasificación y expedientes de ejemplo, repartidos entre departamentos.
  await insertar(main, 'subfondo', [
    { id: 1, id_Dependencia: 1, codigo: 'SAF', subfondo: 'Secretaría de Administración y Finanzas' },
    { id: 2, id_Dependencia: 2, codigo: 'SAP', subfondo: 'Secretaría de Asuntos Parlamentarios' },
    { id: 3, id_Dependencia: 3, codigo: 'CPL', subfondo: 'Contraloría del Poder Legislativo' },
  ]);
  await insertar(main, 'secciones', [
    { id: 1, id_subfondo: 1, codigo: '4C', seccion: 'Recursos Humanos', status: 1, id_tipo_seccion: 1 },
    { id: 2, id_subfondo: 1, codigo: '6C', seccion: 'Recursos Materiales y Obra Pública', status: 1, id_tipo_seccion: 1 },
    { id: 3, id_subfondo: 2, codigo: '1S', seccion: 'Proceso Legislativo', status: 1, id_tipo_seccion: 2 },
    { id: 4, id_subfondo: 3, codigo: '10C', seccion: 'Control y Auditoría', status: 1, id_tipo_seccion: 1 },
  ]);
  await insertar(main, 'secciones_dir', [
    { id_seccion: 2, id_Departamento: 1 }, { id_seccion: 2, id_Departamento: 2 },
    { id_seccion: 1, id_Departamento: 3 }, { id_seccion: 1, id_Departamento: 4 },
    { id_seccion: 3, id_Departamento: 5 }, { id_seccion: 3, id_Departamento: 6 },
    { id_seccion: 4, id_Departamento: 7 },
  ]);
  const plazos = { status: 1, anio_tramite: 2, anios_consentracion: 5, total_anios: 7 };
  await insertar(main, 'series', [
    { id: 1, idSeccion: 2, codigo: '6C.4', serie: 'Adquisiciones', departamento_id: 1, ...plazos },
    { id: 2, idSeccion: 2, codigo: '6C.6', serie: 'Contratos', departamento_id: 1, ...plazos },
    { id: 3, idSeccion: 2, codigo: '6C.17', serie: 'Inventario físico y control de bienes muebles', departamento_id: 2, ...plazos },
    { id: 4, idSeccion: 1, codigo: '4C.3', serie: 'Expediente único de personal', departamento_id: 3, ...plazos },
    { id: 5, idSeccion: 1, codigo: '4C.5', serie: 'Nómina de pago de personal', departamento_id: 3, ...plazos },
    { id: 6, idSeccion: 1, codigo: '4C.16', serie: 'Relaciones laborales', departamento_id: 4, ...plazos },
    { id: 7, idSeccion: 3, codigo: '1S.2', serie: 'Diario de debates', departamento_id: 5, ...plazos },
    { id: 8, idSeccion: 3, codigo: '1S.5', serie: 'Comisiones y comités', departamento_id: 6, ...plazos },
    { id: 9, idSeccion: 4, codigo: '10C.3', serie: 'Auditorías', departamento_id: 7, ...plazos },
  ]);
  await insertar(main, 'sub_series', [
    { id: 1, idSerie: 1, codigo: '6C.4.1', subserie: 'Licitaciones públicas', id_Departamento: 1, ...plazos },
    { id: 2, idSerie: 1, codigo: '6C.4.2', subserie: 'Adjudicaciones directas', id_Departamento: 1, ...plazos },
    { id: 3, idSerie: 5, codigo: '4C.5.1', subserie: 'Nómina quincenal', id_Departamento: 3, ...plazos },
    { id: 4, idSerie: 9, codigo: '10C.3.1', subserie: 'Auditorías financieras', id_Departamento: 7, ...plazos },
  ]);

  const exp = (nombre_ex: string, anio: string, id_serie: number | null, id_subserie: number | null, cerrado = false) => ({
    nombre_ex, anio, id_serie, id_subserie, status: true, rfc_usuario_expediente: rfc,
    fecha_cierre_exp: cerrado ? `${anio}-12-15` : null,
  });
  await insertar(main, 'expediente_serie_subses', [
    exp('Licitación LP-001 Papelería', '2026', null, 1),
    exp('Licitación LP-002 Equipo de cómputo', '2026', null, 1),
    exp('Adjudicación AD-014 Mantenimiento', '2025', null, 2, true),
    exp('Contratos de arrendamiento', '2026', 2, null),
    exp('Levantamiento físico de inventario', '2025', 3, null, true),
    exp('Resguardos de mobiliario', '2026', 3, null),
    exp('Altas de personal primer semestre', '2026', 4, null),
    exp('Nómina quincenal enero-junio', '2026', null, 3),
    exp('Nómina quincenal julio-diciembre', '2025', null, 3, true),
    exp('Convenios sindicales', '2026', 6, null),
    exp('Diario de debates, primer periodo ordinario', '2026', 7, null),
    exp('Dictámenes de la Comisión de Gobernación', '2026', 8, null),
    exp('Auditoría financiera AF-03', '2025', null, 4, true),
    exp('Auditoría financiera AF-07', '2026', null, 4),
  ]);
  console.log('🌱 Datos de prueba cargados.');
}

async function run() {
  if (process.env.DEV_DB_SETUP !== 'true') {
    console.log('DEV_DB_SETUP no es "true": se omite la preparación de la base local.');
    return;
  }
  const rfc = process.env.DEV_ADMIN_RFC || 'ADMI010101';
  const password = process.env.DEV_ADMIN_PASSWORD;
  const safLocal =
    (process.env.SAF_DB_HOST ?? 'localhost') === (process.env.DB_HOST ?? 'localhost') &&
    String(process.env.SAF_DB_PORT ?? 3306) === String(process.env.DB_PORT ?? 3306);

  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  const main = app.get<Sequelize>(getConnectionToken());
  const saf = app.get<Sequelize>(getConnectionToken('saf'));

  await crearTablas(main);
  await aplicarMigraciones(main);

  let adminId: number | null = null;
  if (!safLocal) {
    console.log('La base SAF está en otro servidor: no se modifica.');
  } else if (!password) {
    console.warn('Falta DEV_ADMIN_PASSWORD en backend/.env: no se crea el usuario de prueba.');
    await crearTablas(saf);
  } else {
    await crearTablas(saf);
    adminId = await sembrarSaf(saf, rfc, password);
  }
  await sembrarPrincipal(main, adminId, rfc);
  // app.close() falla con conexiones con nombre (@nestjs/sequelize busca solo la predeterminada),
  // así que se cierran a mano.
  await Promise.all([main.close(), saf.close()]);
  console.log('✅ Base local lista.');
}

run().then(() => process.exit(0)).catch((e) => {
  console.error(e);
  process.exit(1);
});
