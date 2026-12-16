# API del cuadro de clasificación del OSFEM

Entrega en una sola consulta las secciones, series, subseries y subsubseries activas del OSFEM,
con sus plazos de conservación, destino final, valores y tipos documentales. Es de solo lectura.

## Cómo conectarse

La API usa OAuth 2.0 con el flujo *client credentials*. No hay que instalar nada: basta con poder
hacer peticiones HTTP. Si tu plataforma ya tiene una librería de OAuth 2.0, también funciona.

| Dato | Valor |
| --- | --- |
| Dirección del token | `{BASE}/api/externo/oauth/token` |
| `grant_type` | `client_credentials` |
| `client_id` y `client_secret` | Se entregan por separado |
| `scope` | No se usa |

`{BASE}` es la dirección del servidor, que se entrega junto con las credenciales. En desarrollo local
es `http://localhost:3050`.

**1. Pedir un token.** Dura una hora; se puede reutilizar durante ese tiempo.

```bash
curl -X POST "$BASE/api/externo/oauth/token" \
  -d grant_type=client_credentials \
  -d client_id=osfem \
  -d client_secret="$SECRETO"
```

```json
{ "access_token": "eyJhbGciOi...", "token_type": "Bearer", "expires_in": 3600 }
```

Los datos van como formulario (`application/x-www-form-urlencoded`). El `client_id` y el
`client_secret` también pueden enviarse en la cabecera `Authorization: Basic`.

**2. Consultar con el token.**

```bash
curl -H "Authorization: Bearer $TOKEN" "$BASE/api/externo/osfem"
```

Cuando el token vence, la consulta responde 401: pide otro y repite la consulta.

| Petición | Código | Significado |
| --- | --- | --- |
| Token | 400 | `invalid_request` o `unsupported_grant_type`: revisa `grant_type` |
| Token | 401 | `invalid_client`: `client_id` o `client_secret` incorrectos |
| Consulta | 401 | Falta el token o ya venció |
| Consulta | 404 | El subfondo del OSFEM no está registrado |

Las llamadas deben hacerse desde un servidor, no desde el navegador, y en producción siempre por HTTPS.

### Probar con Postman

1. Importa `SEAPLEM-OSFEM.postman_collection.json`, que está junto a este documento.
2. En la pestaña *Variables* de la colección, llena `base`, `client_id` y `client_secret`.
3. Ejecuta **1. Pedir token** y después **2. Cuadro del OSFEM**. El token se guarda solo.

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

1. Genera un `client_secret` por cada sistema: `openssl rand -hex 24`
2. Agrégalo en `backend/.env` como `API_EXTERNA_USUARIOS=osfem:SECRETO` (es decir, `client_id:client_secret`). Para varios sistemas, sepáralos con coma.
   El secreto debe tener al menos 32 caracteres y no puede llevar comas.
3. Recrea el contenedor para que lo tome: `docker compose up -d --force-recreate backend`

Para quitar el acceso a un sistema, borra su cuenta y repite el paso 3. Los tokens que tenga dejan de servir.

Estas cuentas solo abren `/api/externo`; no sirven para entrar a SEAPLEM.
