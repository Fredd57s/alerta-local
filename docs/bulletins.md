# Registro y administración de boletines

Un integrante contrasta cada aviso con el [INAMHI](https://servicios.inamhi.gob.ec/alertas/) o con [Gestión de Riesgos](https://www.gestionderiesgos.gob.ec/mapa-de-monitoreo-de-amenaza-de-inundaciones-bajo-pronostico-de-precipitaciones/). Comprueba la zona, vigencia y procedencia con otra persona y copia el enlace al documento concreto. Los avisos oficiales se ingresan manualmente; no son datos meteorológicos de Open-Meteo ni predicciones propias de inundación o socavón.

## Importación y actualización

Guarda una lista JSON en `apps/api/bulletins.local.json`. Cada boletín conserva el formato actual:

```json
[
  {
    "id": "example-rain-0101",
    "canton": "0101",
    "title": "Aviso de lluvia intensa en Cuenca",
    "hazard": "rain",
    "source": "INAMHI",
    "url": "https://servicios.inamhi.gob.ec/alertas/",
    "startsAt": "2025-01-01T15:00:00-05:00",
    "endsAt": "2025-01-01T18:00:00-05:00",
    "checkedAt": "2025-01-01T14:50:00-05:00"
  }
]
```

Las fechas del ejemplo son ilustrativas; sustituye los datos por los del aviso real. Las fechas deben incluir zona horaria, `startsAt` debe ser anterior a `endsAt`, y `checkedAt` no puede estar en el futuro. Se aceptan `rain`, `flood` y `sinkhole`, cantones del catálogo de `GET /locations` y URLs HTTPS bajo `gob.ec`. La revisión humana debe confirmar que el enlace corresponde al boletín.

Desde la raíz ejecuta `npm run alerts:import -- bulletins.local.json`. La ruta se resuelve desde `apps/api`; el archivo local está excluido de Git. Usa un ID estable por aviso y cantón. Si el mismo aviso cubre varios cantones, registra una fila por cantón con IDs distintos.

La importación es transaccional. Un ID nuevo crea un boletín y un evento inicial de historial. Reimportar el mismo ID actualiza esa fila; se registra un evento de actualización solo si cambió algún dato. Reimportar los mismos datos no genera otro evento. Los campos de cancelación se conservan al actualizar un boletín cancelado. Omitir un ID del JSON no modifica ni elimina la fila.

## Cancelar un boletín

Para cancelar un boletín programado o vigente, usa una entrada de cancelación con su ID estable. Los boletines vencidos no se cancelan: conservan su estado de vencidos por fin natural de vigencia. El motivo de cancelación es opcional:

```json
[
  {
    "action": "cancel",
    "id": "example-rain-0101",
    "reason": "Aviso retirado por la fuente oficial"
  }
]
```

Guarda la lista en el JSON local y ejecuta el mismo comando: `npm run alerts:import -- bulletins.local.json`. El importador registra la hora de cancelación, conserva `startsAt` y `endsAt`, guarda el motivo cuando se proporciona y agrega un evento con los valores anteriores y nuevos dentro de la misma transacción. La fila no se elimina. Una segunda cancelación del mismo ID se rechaza y no crea un evento adicional.

Un boletín cancelado no vuelve a mostrarse como activo. Una reimportación ordinaria puede actualizar sus datos, pero no lo reactiva ni borra la fecha o el motivo de cancelación. Para cancelar un boletín todavía no iniciado también se usa esta operación; no se cambia `endsAt` para representar una cancelación.

## Estados y consultas

El estado se deriva de las fechas y de `cancelledAt`, no de una etiqueta editable:

- **Programado:** no está cancelado y `startsAt` está en el futuro.
- **Vigente:** no está cancelado, `startsAt` ya llegó y `endsAt` aún no llegó.
- **Vencido:** no está cancelado y `endsAt` ya llegó.
- **Cancelado:** `cancelledAt` tiene valor, sin importar sus fechas originales.

`GET /alerts?cantonId=0101` devuelve solo boletines vigentes. Excluye cancelados, programados y vencidos. El historial almacena eventos `CREATE`, `UPDATE` y `CANCEL`, con instante de operación y snapshots JSON anterior/nuevo cuando correspondan. Repetir una importación idéntica no añade un evento. No se eliminan eventos al actualizar el boletín.

El estado `manual` de la respuesta indica que la API pudo consultar el registro local; no significa que haya una alerta activa. `unavailable` indica que el registro no se pudo consultar. La ausencia de boletines no confirma que no exista riesgo: revisa también las fuentes oficiales. Con la app abierta, el botón Actualizar solicita una nueva lectura.

La migración nueva debe aplicarse en cada base antes de usar esta versión de la API. En CI, el workflow ejecuta `npm run db:migrate` contra su PostgreSQL de pruebas. Para una base local configurada, ejecuta el mismo comando después de establecer `DATABASE_URL`; no uses una base de producción para pruebas.
