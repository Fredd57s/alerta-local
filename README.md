# Alerta Local

App móvil de prevención de riesgos en Ecuador. Permite consultar el pronóstico por coordenadas, revisar boletines por cantón y acceder a guías de lluvia intensa, inundaciones y socavones. La interfaz está en español y los nombres de código en inglés.

| Inicio | Alertas | Asistente |
| --- | --- | --- |
| ![Inicio en Cuenca](docs/demo.png) | ![Simulacro de lluvia intensa](docs/alerts.png) | ![Consulta por texto](docs/assistant.png) |

Capturas de la app en la vista web móvil, con la simulación activada. [Diseño de referencia Radar + Andina](docs/design.png)

## Primer arranque

Instala Git y Node.js 22.20 con npm 10. Abre una terminal en la carpeta que contiene este archivo. En Windows conviene usar una ruta corta, por ejemplo `C:\dev\alerta-local`, para la compilación nativa. Si PowerShell bloquea `npm.ps1`, usa `npm.cmd` en los mismos comandos.

1. Ejecuta `npm ci` una vez. El script de instalación prepara los dos proyectos y genera el cliente de Prisma.
2. En la primera terminal ejecuta `npm run api`. Comprueba [la API](http://localhost:3000/health) y abre [Swagger](http://localhost:3000/docs) para probar las rutas.
3. En otra terminal ejecuta `npm run web`. Abre [la vista web](http://localhost:8081) para probar el flujo antes de compilar Android. Si Expo propone otro puerto, ajusta `WEB_ORIGIN` en `apps/api/.env` y reinicia la API.
4. En Inicio pulsa **Probar simulación de Cuenca**. Revisa el gráfico, abre el aviso, entra en la guía y pregunta «¿Lloverá esta tarde?» al asistente. Pulsa **Salir** en la franja ámbar para volver a los datos de tu ubicación.

El pronóstico y el buscador funcionan con la API local sin configurar PostgreSQL. Si el servidor está desconectado, las guías, la lista de emergencia y la simulación siguen disponibles dentro de la app instalada. Para la primera descarga de la vista web se necesita el servidor de Expo.

En Windows, si Node muestra `UNABLE_TO_VERIFY_LEAF_SIGNATURE` y el navegador sí confía en el certificado de tu red, ejecuta `$env:NODE_OPTIONS="--use-system-ca"` en PowerShell antes de instalar o arrancar la API. Node usará también los certificados de confianza del sistema durante esa sesión.

## Android Studio

Instala Android Studio, el SDK de Android 36, Platform Tools, Build Tools 36.0.0, CMake 3.22.1, NDK 27.1.12297006 y un dispositivo virtual. Para React Native 0.81 se recomienda JDK 17. Configura `ANDROID_HOME` y añade `platform-tools` al PATH. La primera compilación descarga Gradle y las dependencias de Android.

Si aparece `NDK not configured`, abre **SDK Manager → SDK Tools → Show Package Details → NDK (Side by side)** y comprueba la versión. Si tu equipo ya tiene el NDK 28.2.13676358, puedes seleccionarlo en la terminal de PowerShell con `$env:ORG_GRADLE_PROJECT_ndkVersion="28.2.13676358"` antes de ejecutar `npm run android`. Este ajuste dura solo durante esa sesión.

- En **Device Manager** inicia un emulador. Deja la API en ejecución y ejecuta `npm run android` desde la raíz. Expo genera el proyecto nativo, instala la compilación de desarrollo e inicia Metro. Puedes abrir `apps/mobile/android` en Android Studio después de generarlo.
- Para continuar con la compilación ya instalada, usa `npm run mobile` y pulsa **a**. Recompila al cambiar plugins o dependencias nativas. El módulo de reconocimiento de voz requiere esta compilación de desarrollo.
- El emulador accede a la API por `http://10.0.2.2:3000`. Para probar con un Android físico conectado por USB, activa la depuración, ejecuta `adb reverse tcp:3000 tcp:3000` y crea `apps/mobile/.env` con `EXPO_PUBLIC_API_URL=http://127.0.0.1:3000`. Reinicia Metro. Quita esa variable al volver al emulador o al navegador. Para un servidor publicado usa una URL HTTPS.
- Concede los permisos al solicitar ubicación o voz. La disponibilidad del reconocimiento depende del servicio de voz y del idioma del dispositivo. El teclado permite probar las mismas preguntas. [Configuración de Expo para Android](https://docs.expo.dev/workflow/android-studio-emulator/)

### Usar el APK de desarrollo ya compilado

Si recibiste `alerta-local-dev-x86_64.apk` junto al proyecto, inicia un emulador **x86_64** en Android Studio y arrastra el APK a su ventana para instalarlo. Desde la raíz del repositorio, tras instalar las dependencias, ejecuta `npm run api` y, en otra terminal, `npm run mobile`. Pulsa **a** en la terminal de Expo. El APK de desarrollo necesita Metro para cargar el código. Para un teléfono ARM64 compila con `npm run android` y el dispositivo conectado.

En Windows se verificó la compilación x86_64 con NDK 28.2.13676358. Si Ninja informa `Filename longer than 260 characters`, clona el repositorio en una ruta corta como `C:\dev\al` y ejecuta allí `npm ci` y `npm run android`. Las carpetas generadas contienen rutas absolutas, así que usa una copia limpia del repositorio.

## Base de datos y boletines

Para usar el registro de boletines, inicia Docker Desktop y ejecuta desde la raíz en PowerShell:

```powershell
Copy-Item apps/api/.env.example apps/api/.env
docker compose up -d --wait
npm run db:migrate
```

Copia el archivo solo durante la configuración inicial. También puedes definir `DATABASE_URL` para una base PostgreSQL propia y ejecutar la migración. Reinicia `npm run api` después del cambio. Las credenciales del ejemplo corresponden a desarrollo local. Para apagar la base de Docker conservando el volumen usa `docker compose down`.

Los boletines se revisan e importan manualmente. La tabla comienza vacía. El código filtra por cantón y vigencia, y presenta el enlace a la fuente. Un registro vacío o inaccesible no determina la seguridad de un sector. El mapa normal muestra el centro de la localidad con OpenStreetMap. El área coloreada del simulacro es una ilustración ficticia. [Procedimiento de importación](docs/bulletins.md)

## Estructura y pruebas

La [guía del backend](docs/backend.md) incluye consultas de ejemplo por GPS y cantón, fuentes del catálogo, unidades, caché y errores HTTP.

| Ruta | Responsabilidad |
| --- | --- |
| `apps/mobile/app` | Expo Router, navegación, ubicación, Inicio, Alertas, Prevención y Asistente |
| `apps/mobile/src` | Componentes, consultas REST, estado, SQLite, voz y reglas de preguntas |
| `apps/api/src` | NestJS, controladores, integración meteorológica e importación de boletines |
| `apps/api/prisma` | Esquema y migraciones de PostgreSQL |
| `packages/contracts/index.d.ts` | Tipos compartidos por el servidor y el móvil |
| `tests` | Pruebas del pronóstico, boletines, catálogo y asistente |
| `apps/api/test` | Pruebas HTTP de NestJS y del contrato publicado en Swagger |

- `npm run check` valida TypeScript y ejecuta las pruebas.
- `npm run build:api` compila el servidor. `npm run build:web` genera la vista web en `apps/mobile/dist`.
- `npm run db:generate` actualiza Prisma Client después de modificar el esquema.
- GitHub Actions ejecuta instalación, migraciones, verificaciones y compilación en cada pull request y al integrar cambios en main.

La app utiliza el pronóstico horario de [Open-Meteo](https://open-meteo.com/) bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) para el proyecto académico. Convierte las marcas de fin de intervalo en horas de inicio. El mapa enlaza a [OpenStreetMap y sus colaboradores](https://www.openstreetmap.org/copyright). Las guías se apoyan en [Gestión de Riesgos](https://www.gestionderiesgos.gob.ec/inamhi-lluvias-y-tormentas-electricas-en-distintos-sectores-del-pais/) y [ECU 911](https://www.ecu911.gob.ec/gestion-de-la-atencion-de-emergencias/).

**Para el equipo** · [Publicar el repositorio, repartir las primeras tareas y revisar cambios](CONTRIBUTING.md)
