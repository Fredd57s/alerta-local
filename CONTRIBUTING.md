# Trabajo en equipo

## Subir el proyecto por primera vez

La carpeta original ya contiene un repositorio Git con la rama `main`. Si usas el ZIP, extráelo y ejecuta primero `git init -b main`, `git add .` y `git commit -m "Initial Alerta Local project"` en la carpeta que contiene el README.

Una persona crea un repositorio vacío llamado `alerta-local` en GitHub. Deja desmarcadas las opciones de crear README, licencia y gitignore porque el proyecto ya contiene sus archivos. Sustituye USUARIO por el propietario real.

```sh
git remote add origin https://github.com/USUARIO/alerta-local.git
git push -u origin main
```

En Settings → Collaborators, invita a las otras tres personas. Cada integrante trabaja desde su cuenta y su propio clon. Quien creó el repositorio puede conservar la carpeta inicial.

```sh
git clone https://github.com/USUARIO/alerta-local.git
cd alerta-local
npm ci
npm run check
```

## Primeras cuatro tareas

Crea una Issue por fila. En GitHub Projects pueden usar las columnas Pendiente, En curso, En revisión y Terminado. Anoten en cada Issue su responsable y quién revisará el cambio.

| Responsable | Rama sugerida y archivos | Primera entrega comprobable |
| --- | --- | --- |
| 1 · Interfaz y GPS | `feat/location-ux`, `apps/mobile/app/location.tsx`, `src/ui.tsx` del móvil | Probar permiso denegado, búsqueda y favoritos en Android. Añadir un filtro para mostrar solo favoritos y revisar letra grande a 320 px. |
| 2 · API y pronóstico | `feat/backend`, `apps/api/src/locations.ts`, `forecast.ts`, `app.ts`, `tests` | Ampliar el catálogo con códigos cantonales verificados y probar datos faltantes, tiempo de espera y cambio de hora. [Guía de integración](docs/backend.md) |
| 3 · Alertas y prevención | `feat/bulletin-review`, `apps/api/src/alerts.ts`, `apps/api/prisma`, `alerts.tsx`, `prevention.tsx` | Ensayar la importación en una base de pruebas y documentar la revisión de fuentes. Añadir retiro de boletines cancelados antes de su vencimiento. |
| 4 · Asistente y voz | `feat/voice-queries`, `apps/mobile/src/assistant.ts`, `apps/mobile/app/(tabs)/assistant.tsx` | Probar el micrófono y la lectura en Android real, registrar variantes de español ecuatoriano y agregar consultas por hora exacta con sus pruebas. |

Acuérdense de revisar entre todos cualquier cambio en `packages/contracts`. Al agregar una dependencia desde `apps/mobile` o `apps/api`, confirmen también el archivo `package-lock.json` de esa misma carpeta. Usen nombres en inglés en el código y texto en español para el usuario.

## Flujo de cada tarea

1. Actualiza tu copia con `git switch main` y `git pull --ff-only`.
2. Crea una rama por tarea, por ejemplo `git switch -c feat/location-ux`.
3. Ejecuta `npm run check` y prueba el flujo afectado. Revisa `git status` y `git diff`.
4. Agrega los archivos específicos con `git add apps/mobile/app/location.tsx`. Adapta la ruta al cambio.
5. Guarda y publica con `git commit -m "Add favorites filter to location picker"` y `git push -u origin feat/location-ux`.
6. Abre el pull request hacia `main`. Incluye `Closes #N` con el número real de la Issue, pasos y capturas. Una segunda persona revisa y comprueba que GitHub Actions termine correctamente.

## Prueba de entrega

- [ ] La pantalla de inicio muestra el lugar elegido, el intervalo y la probabilidad. Al cambiar de ciudad desaparecen los datos de la anterior.
- [ ] La simulación conserva su etiqueta en todas las pestañas y desaparece al salir.
- [ ] Sin conexión, la guía abre y el último pronóstico queda identificado como guardado.
- [ ] La lista de la mochila persiste tras reiniciar y el teclado funciona con micrófono denegado.
- [ ] El asistente responde sobre la localidad activa y abre la guía correcta. El acceso al 9-1-1 se comprueba sin realizar una llamada.

Las notificaciones push y la adquisición automatizada de avisos oficiales quedan para una fase posterior con una fuente validada y deduplicación por boletín.
