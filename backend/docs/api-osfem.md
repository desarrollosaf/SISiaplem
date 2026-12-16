# API del cuadro de clasificación del OSFEM

Entrega en una sola consulta las secciones, series, subseries y subsubseries activas del OSFEM,
con sus plazos de conservación, destino final, valores y tipos documentales. Es de solo lectura.

## Cómo conectarse

`{BASE}` es la dirección del servidor, que se entrega junto con el usuario y la contraseña.
En desarrollo local es `http://localhost:3050`.

**1. Pedir un token.** Dura una hora.

```
POST {BASE}/api/externo/login
Content-Type: application/json

{ "usuario": "osfem", "password": "<contraseña>" }
```

```json
{ "access_token": "eyJhbGciOi...", "token_type": "Bearer", "expires_in": 3600 }
```

**2. Consultar con el token.**

```
GET {BASE}/api/externo/osfem
Authorization: Bearer <access_token>
```

Cuando el token vence, la consulta responde 401: pide otro y repite la consulta.

| Código | Significado |
| --- | --- |
| 200 | Correcto, respuesta en JSON (UTF-8) |
| 401 | En el login, usuario o contraseña incorrectos. En la consulta, falta el token o ya venció |
| 404 | El subfondo del OSFEM no está registrado |

Las llamadas deben hacerse desde un servidor, no desde el navegador, y en producción siempre por HTTPS.

### Probar con Postman

1. Importa `SEAPLEM-OSFEM.postman_collection.json`, que está junto a este documento.
2. En la pestaña *Variables* de la colección, llena `base`, `usuario` y `password`.
3. Ejecuta **1. Iniciar sesión** y después **2. Cuadro del OSFEM**. El token se guarda solo.

## Respuesta

```json
{
  "subfondo": { "id": 3, "codigo": "OSFEM", "nombre": "ÓRGANO SUPERIOR DE FISCALIZACIÓN DEL ESTADO DE MÉXICO" },
  "totales": { "secciones": 12, "series": 37, "subseries": 49, "subsubseries": 10 },
  "secciones": [
    {
      "id": 12,
      "codigo": "PLEM/OSFEM/4C",
      "nombre": "Administración, mantenimiento y suministro de recursos",
      "tipo": "Común",
      "unidades_administrativas": ["UNIDAD DE ADMINISTRACIÓN"],
      "series": [
        {
          "id": 131,
          "codigo": "PLEM/OSFEM/4C.2",
          "nombre": "Gestión de recursos humanos",
          "unidad_administrativa": null,
          "plazos_conservacion": { "anios_tramite": 2, "anios_concentracion": 3, "anios_total": 5 },
          "destino_final": "Eliminación",
          "tecnica_seleccion": "Total",
          "valores_documentales": ["Administrativo"],
          "tipos_documentales": ["Constancia", "Contrato"],
          "subseries": []
        }
      ]
    }
  ]
}
```

| Campo | Contenido |
| --- | --- |
| `id` | Identificador interno. Cada nivel tiene su propia numeración. |
| `tipo` | `Sustantiva` o `Común` |
| `plazos_conservacion` | Años en archivo de trámite, en concentración y en total |
| `destino_final` | `Eliminación` o `Conservación` |
| `tecnica_seleccion` | `Total` o `Muestreo` |
| `valores_documentales` | `Administrativo`, `Legal`, `Fiscal`, `Contable` |

- Cada serie trae sus `subseries`, y cada subserie sus `subsubseries`. Si no hay, la lista va vacía.
- Las subseries tienen los mismos campos que las series. Las subsubseries no incluyen
  `unidad_administrativa` ni `valores_documentales`.
- `null` significa que el dato no está capturado en el sistema; no equivale a cero.
- Los registros dados de baja no aparecen.

## Cuentas (para quien administra SEAPLEM)

1. Genera una contraseña por cada sistema: `openssl rand -hex 24`
2. Agrégala en `backend/.env` como `API_EXTERNA_USUARIOS=osfem:CONTRASEÑA`. Para varios sistemas, sepáralos con coma.
   La contraseña debe tener al menos 32 caracteres y no puede llevar comas.
3. Recrea el contenedor para que la tome: `docker compose up -d --force-recreate backend`

Para quitar el acceso a un sistema, borra su cuenta y repite el paso 3. Los tokens que tenga dejan de servir.

Estas cuentas solo abren `/api/externo`; no sirven para entrar a SEAPLEM.
