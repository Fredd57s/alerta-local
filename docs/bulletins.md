# Registro de boletines

Un integrante contrasta cada aviso con el [INAMHI](https://servicios.inamhi.gob.ec/alertas/) o con [Gestión de Riesgos](https://www.gestionderiesgos.gob.ec/mapa-de-monitoreo-de-amenaza-de-inundaciones-bajo-pronostico-de-precipitaciones/). Comprueba la zona, vigencia y procedencia con otra persona. Copia el enlace al documento concreto. Los avisos se cargan mediante un comando local con acceso a PostgreSQL.

Guarda una lista JSON en `apps/api/bulletins.local.json`. Este ejemplo de formato está vencido y sirve para probar el filtrado en una base de desarrollo.

```json
[
  {
    "id": "example-expired-0101",
    "canton": "0101",
    "title": "Ejemplo vencido de lluvia intensa",
    "hazard": "rain",
    "source": "Ejemplo de formato",
    "url": "https://servicios.inamhi.gob.ec/alertas/",
    "startsAt": "2020-01-01T15:00:00-05:00",
    "endsAt": "2020-01-01T18:00:00-05:00",
    "checkedAt": "2020-01-01T14:50:00-05:00"
  }
]
```

Desde la raíz del proyecto usa `npm run alerts:import -- bulletins.local.json`. La ruta se resuelve dentro de `apps/api`. El archivo queda excluido de Git. Usa un ID estable por aviso y cantón. Si un mismo aviso abarca dos cantones, incluye una fila por cantón con IDs distintos.

El importador valida toda la lista antes de escribir y usa una transacción. Acepta los tipos `rain`, `flood` y `sinkhole`, una URL HTTPS bajo `gob.ec`, fechas con zona horaria y un código de cuatro dígitos presente en `GET /locations`. La revisión humana determina si el enlace corresponde al aviso. Reimportar un ID actualiza esa fila. Omitir un ID del archivo conserva su registro anterior.

Consulta `GET /alerts?cantonId=0101`. La API devuelve los boletines cuya fecha de inicio ya llegó y cuya fecha de fin es posterior a la consulta. El estado `manual` indica acceso al registro local y `unavailable` indica que no se pudo consultarlo. Con la app abierta, el botón Actualizar solicita una nueva lectura.
