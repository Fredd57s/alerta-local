# API de Alerta Local

Desde la raíz, usa Node 22 y ejecuta `npm ci` la primera vez. Inicia el servidor con `npm run api`. Abre [Swagger](http://localhost:3000/docs) para probar las rutas o consulta [OpenAPI en JSON](http://localhost:3000/docs-json). Reinicia el servidor después de editar el código.

El catálogo y el pronóstico funcionan sin PostgreSQL. La consulta real de lluvia requiere internet. El servidor lee `PORT`, `WEB_ORIGIN` y la variable opcional `DATABASE_URL` desde el entorno o `apps/api/.env`. El archivo local queda fuera de Git. El móvil solo necesita la URL pública de la API.

## Prueba manual

| Solicitud GET | Resultado esperado |
| --- | --- |
| [`/health`](http://localhost:3000/health) | `{"status":"ok"}` confirma que NestJS responde. |
| [`/locations`](http://localhost:3000/locations) | Catálogo de 28 localidades. |
| [`/locations?query=galapagos`](http://localhost:3000/locations?query=galapagos) | Puerto Baquerizo Moreno, Puerto Villamil y Puerto Ayora. |
| [`/forecast?lat=-2.8974&lon=-79.0045`](http://localhost:3000/forecast?lat=-2.8974&lon=-79.0045) | Pronóstico por coordenadas para Cuenca. |
| [`/forecast?cantonId=2003`](http://localhost:3000/forecast?cantonId=2003) | Pronóstico para el punto de referencia de Puerto Ayora. |
| [`/alerts?cantonId=0101`](http://localhost:3000/alerts?cantonId=0101) | Boletines vigentes de Cuenca o estado `unavailable` si falta la base. |

La búsqueda acepta un filtro de hasta 100 caracteres por localidad, provincia, código o alias como «El Coca» o «Lago Agrio». Ignora mayúsculas y tildes. Los códigos tienen cuatro caracteres y conservan los ceros iniciales. En el pronóstico elige un solo método de consulta, con ambas coordenadas o con un código del catálogo.

## Integración con el móvil

- **Interfaz y GPS.** Usa los tipos de [contracts](../packages/contracts/index.d.ts). Una ubicación GPS puede tener `canton: null`. Envía sus coordenadas a `/forecast` y pide elegir un cantón para consultar boletines. Para el emulador Android la URL base es `http://10.0.2.2:3000`.
- **Boletines.** `manual` identifica una consulta a la base de avisos revisados. Con `unavailable` se desconoce el estado de los boletines. Una lista vacía no garantiza que la zona sea segura. Consulta el [procedimiento de revisión](bulletins.md).
- **Asistente.** Usa los mismos datos que Inicio. Formatea `hours[].start` en segundos Unix con la zona `timeZone` de la respuesta. `fetchedAt` viene en milisegundos Unix. `probability` está en porcentaje y `precipitation` en mm. Muestra `null` como «Sin dato» y conserva los ceros reales.

El pronóstico cubre la hora en curso y las 23 siguientes. La probabilidad de precipitación no permite afirmar si habrá inundaciones o socavones. Usa la fuente y vigencia del boletín para comunicar un aviso.

## Cómo procesa el servidor una consulta

El [controlador](../apps/api/src/app.ts) resuelve la ubicación. [ForecastService](../apps/api/src/forecast.ts) valida y redondea las coordenadas a tres decimales. Solo envía a Open-Meteo las coordenadas redondeadas y los parámetros meteorológicos. No guarda un historial de consultas en PostgreSQL.

El servicio pide 26 marcas horarias a [Open-Meteo](https://open-meteo.com/en/docs). La medición al cierre del intervalo se asigna a su inicio. Una marca adicional permite completar 24 intervalos si cambia la hora durante la descarga. Se descartan series sin mediciones útiles, con intervalos discontinuos o valores fuera de rango.

Cada proceso conserva hasta 256 pronósticos en memoria. Una entrada vence a los diez minutos o al cambiar de hora, lo que ocurra primero. Las consultas simultáneas para el mismo punto comparten una descarga. Los errores se descartan para permitir reintentos.

| Estado HTTP | Cómo actuar |
| --- | --- |
| 400 | Revisar coordenadas, código o parámetros repetidos. |
| 502 | Los datos recibidos no se pueden usar. Evitar mostrar una predicción nueva. |
| 503 | El proveedor no respondió correctamente o falló la conexión. Reintentar más tarde. |
| 504 | Se agotaron los ocho segundos de espera. Permitir reintentar. |

Si el móvil usa un pronóstico guardado tras un fallo, debe mostrar la fecha de descarga y señalar que es una copia guardada.

## Pruebas y fuentes

`npm run check` verifica TypeScript, ejecuta las pruebas unitarias y levanta temporalmente la API compilada en un puerto local libre para probar HTTP. Para ejecutar solo estas últimas usa `npm run test:http --prefix apps/api`. Las pruebas simulan Open-Meteo y no requieren claves ni una base de datos.

El [catálogo](../apps/api/src/locations.ts) incluye las 24 capitales provinciales, Durán, Manta, Puerto Villamil y Puerto Ayora. Los códigos se contrastaron con el [Clasificador Geográfico Estadístico 2026 del INEC](https://aplicaciones2.ecuadorencifras.gob.ec/SIN/descargas/cge2026.pdf). Las 16 coordenadas añadidas proceden del [archivo de Ecuador de GeoNames](https://download.geonames.org/export/dump/EC.zip), con [licencia de atribución CC BY](https://www.geonames.org/export/). Cada punto representa una localidad y no delimita el cantón. Para ampliar la cobertura, verifica el código, la provincia y las coordenadas, y añade una prueba de búsqueda.
