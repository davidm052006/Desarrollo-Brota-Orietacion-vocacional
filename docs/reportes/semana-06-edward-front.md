# Semana 6 · Edward · Capa Front

## Alcance

Se contrastó el contrato HTTP de `GET /api/programas` con los dobles de
`frontend/src/services/programasService.msw.test.js`. Aunque el nombre del
archivo menciona MSW, estos tests simulan `fetch` con `vi.stubGlobal`; no son
pruebas de integración ni hacen solicitudes a la base de datos.

La API se ejecutó en `localhost:3001` contra Supabase local (`brota-demo`,
API `127.0.0.1:55321`). Se inició con `supabase start`; no se ejecutó
`supabase db reset` ni se usó la configuración remota del backend.

## Respuestas observadas

| Solicitud local | HTTP | Respuesta observada |
|---|---:|---|
| `GET /api/programas?page=1&limit=1` | 200 | `{ success: true, data, total: 2, page: 1, limit: 1, totalPages: 2 }`. El registro contiene `id`, `nombre`, `tipo`, `area_academica`, `duracion`, `modalidad`, `costo_matricula` e `instituciones`. |
| `GET /api/programas/no-existe` | 404 | `{ success: false, message: "Ruta no encontrada" }` |
| `GET /api/programas?page=-1&limit=24` | 500 | `{ success: false, message: "Error interno del servidor" }` |

El caso de error se provocó con paginación negativa; la petición es GET y no
modifica datos. El backend encapsula el error del repositorio y devuelve el
mensaje genérico, sin exponer detalles internos.

## Cambio y pruebas

Los dobles ahora reflejan la forma real de éxito y el campo `message` de los
errores 404 y 500. Se conservó la comprobación de respuesta HTML. `programasService`
ya convierte `message` en `error`, que es el formato consumido por el frontend.

| Caso | Test Vitest |
|---|---|
| Lista paginada | `devuelve datos y metadatos de una respuesta exitosa` |
| Ruta inexistente | `convierte el 404 JSON del backend en un error consumible por la interfaz` |
| Error del repositorio | `convierte el 500 genérico del backend en un error consumible por la interfaz` |

## Mutante

Se quitó temporalmente `json.message` del mapeo de errores en `programasService`.
Los tests de 404 y 500 fallaron: recibieron `Error del servidor (404/500)` en
vez del mensaje real. Se restauró el código; esos tests pasan con el mapeo
correcto.

## Validación

| Comando | Resultado |
|---|---|
| `pnpm --filter frontend test` | 34 archivos y 540 tests pasaron |
