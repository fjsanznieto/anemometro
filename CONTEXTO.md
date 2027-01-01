# Web de viento de Punta Umbría — Contexto central

> Documento único con todo el contexto del proyecto (antes llamado **KiteSpot Live** / **WebEolo**).
> Actualizado: 7 dic 2026. Si algo cambia, se actualiza aquí.

## 1. Qué es

Web de spot para kitesurf en **Punta Umbría (Huelva)** con datos en tiempo real de una estación meteo propia, más
información complementaria (mareas, sol/luna, olas, previsión) y alertas.

- **Estación**: Waldbeck **WTH3‑Halley**, wifi. Se identifica y envía como una **Ecowitt WH2650** (protocolo Ecowitt, servidor personalizado).
- **Repo**: [github.com/fjsanznieto/anemometro](https://github.com/fjsanznieto/anemometro) (desde el 8 dic 2026; antes en `fjsanznieto/fjsanznieto`, donde quedan el código antiguo con KV y el PR #1 de Supabase, aparcado)
- **Nombre y dominio**: sin decidir (ver §7).

## 2. Arquitectura

```
Estación WTH3-Halley (como WH2650) ──POST form cada 5 s──▶ Cloudflare Worker ──▶ almacenamiento
Simulador PowerShell ───────────────────────────────────▶  punta-umbria-windts       │
                                                          .javisanz-984.workers.dev │
GitHub Pages (index.html) ◀────────GET cada 5 s───────────────────┘
```

| Pieza | Hoy en producción (`main`) | En PR #1 (`supabase-migration`, sin mergear) |
|---|---|---|
| Worker | `punta-umbria-wind.ts` (JS). Guarda los **últimos 30** datos en **KV** (`WEATHER_DATA`, clave `history`). **No valida PASSKEY.** GET devuelve un array con `CORS: *`. | `worker.js`: valida PASSKEY contra el secreto `STATION_PASSKEY`, valida rangos, inserta en Supabase. GET `?limit=N` (máx. 500) / `?latest=true`, devuelve `{data, stats, alerts}`. Sigue con `CORS: *`. |
| Almacenamiento | Cloudflare KV | Supabase: tabla `weather_readings` (RLS, lectura pública `anon`), vista `weather_readings_metric` (nudos, °C, hPa), limpieza diaria con pg_cron (borra > 7 días). `supabase.sql` es idempotente. |
| Frontend | `index.html` (Tailwind CDN + Chart.js): velocidad, racha, máx. día, brújula, gráfica de 20 puntos, temp/humedad/presión/UV, aviso "fuera de línea" a los 120 s. | Rediseño: alertas, estado de navegabilidad por rangos de nudos, panel de estadísticas, reintentos. |
| Simulador | `Simulador estacion.ps1` con PASSKEY fija en el código. | PASSKEY por parámetro o `$env:STATION_PASSKEY`; modos `-Storm` y `-Calm`. |
| Deploy | — | `wrangler.toml` (nombre `punta-umbria-windts`) + README con pasos. |

Datos que envía la estación (unidades imperiales, se convierten en web): `windspeedmph`, `windgustmph`, `maxdailygust`,
`winddir`, `tempf`, `humidity`, `baromrelin`, `uv`, `solarradiation`, `rainratein`, `dailyrainin`, `dateutc`, `PASSKEY`, `stationtype`.
Conversiones: nudos = mph × 0,868976 · °C = (°F − 32) × 5/9 · hPa = inHg × 33,86.

## 3. Estado real (conciliado)

Las dos versiones que circulaban son compatibles:

- **"Hoy guarda en KV"** es cierto: lo desplegado es el Worker de `main`.
- **"Migración a Supabase hecha en PR #1"** también: el **código** está listo y revisado, pero **el proyecto de Supabase aún no existe**, el PR no está mergeado y el Worker nuevo no está desplegado.
- El zip `WebEolo.zip` es una copia de lo que hay en `main` (mismos archivos; `worker.js` = `punta-umbria-wind.ts`) con las tildes mal codificadas, más el boceto (`docs/boceto.jpg`).

Problemas detectados que conviene saber:

1. **KV no aguanta el ritmo**: a 1 dato cada 5 s son ~17.300 escrituras al día y el plan gratuito de KV permite 1.000/día. Motivo de más para pasar a Supabase.
2. **El Worker en producción acepta datos de cualquiera** (no comprueba PASSKEY). Lo arregla el PR #1.
3. **CORS sigue abierto** (`*`) también en el PR #1: falta limitarlo al dominio de GitHub Pages (pendiente de la lista).
4. El GET del PR #1 lee Supabase con la clave `service_role`; bastaría la `anon` (hay política de lectura pública) y así el Worker solo usa `service_role` para insertar.
5. Con 7 días de retención a 5 s hay ~121.000 filas; la gráfica de 24 h necesita ~17.300 puntos, así que conviene agregarlos (p. ej. medias/rachas por minuto) en una vista o función SQL en vez de mandarlos todos.
6. Por verificar: intervalo mínimo real de envío de la WTH3‑Halley/WH2650 en modo "servidor personalizado" (en Ecowitt suele ser configurable; confirmar que admite 5 s).
7. Cada visitante hace 1 GET cada 5 s (720/hora). Con pocos usuarios no hay problema con el límite gratuito de Workers (100.000 peticiones/día); si crece, cachear en el Worker o usar Supabase Realtime.

## 4. Pendientes inmediatos

> **7 dic 2026, decisión de Javi**: web en GitHub Pages + Worker de Cloudflare con D1, sin Supabase. Histórico: lecturas brutas
> 48 h y medias por minuto para siempre. Paso 1 (servidor en `worker/`) y paso 2 (web en la raíz: `index.html`, `app.js`, `style.css`, PWA) hechos (primero en el PR #2 del repo antiguo, ahora en este repo),
> a falta de crear D1, los secretos y activar GitHub Pages. Marea, agua, olas, cielo y viento de respaldo vienen de Open-Meteo
> (gratis solo para uso no comercial: con la suscripción habrá que pagar su plan o cambiar de fuente).

- [ ] Crear cuenta y proyecto de **Supabase**; activar `pg_cron`; ejecutar `supabase.sql`.
- [ ] Secretos del Worker: `wrangler secret put SUPABASE_URL`, `SUPABASE_KEY` (service_role), `STATION_PASSKEY` (la PASSKEY va en variables de entorno, nunca en el código).
- [ ] **Seguridad del Worker**: CORS del GET limitado al dominio de la web; PASSKEY validada (PR #1).
- [ ] Revisar y mergear **PR #1**, `wrangler deploy`.
- [ ] Configurar la estación real (app WS View → servidor personalizado → protocolo Ecowitt → URL del Worker).
- [ ] **Gráfica de 24 h** de nudos medios y racha, con la dirección.
- [ ] **PWA** (manifest + service worker, instalable en el móvil).
- [ ] Elegir **nombre y dominio**.

### Control de calidad de los datos (8 dic 2026)
- El servidor descarta saltos imposibles respecto al dato anterior (viento > 30 kt, temperatura > 5 °C o presión > 5 hPa en menos de 2 min); si se repiten 3 veces seguidas se aceptan como cambio real.
- `/api/now` devuelve `quality`: avisa de anemómetro o veleta atascados (mismo valor en 30 min con viento) y de racha menor que la media. Con sensor atascado la web pasa al modelo y pone "estación en revisión".
- Datos de otras estaciones (Flecha Extreme, Meteosurfing): solo con permiso de sus dueños y mostrados con su nombre y enlace; nunca copiados ni alterados.

### Valoración para kite (emoticono en el anemómetro)
Reglas en `app.js` (objeto `KITE`, fácil de ajustar): < 8 kt 😴 · 8–12 🙂 justo · 13–24 😀 buenas · 25–31 😬 solo expertos ·
> 31 kt o racha > 38 ⛔ · racha − media > 12 😟 muy racheado · viento de tierra (side-offshore u offshore) ⚠️ peligroso. Bajo la dirección se indica onshore / side-onshore / sideshore / side-offshore / offshore respecto a la playa, que mira al SSO (BEACH_FACING = 200° en app.js): hasta 30° de diferencia onshore, 67,5° side-on, 112,5° sideshore, 150° side-off, más offshore.
Sector de viento de tierra supuesto por la orientación de la playa (mira al SSO): **pendiente de que Javi lo confirme**.

## 5. Diseño (boceto del 7 feb 2026)

![Boceto](docs/boceto.jpg)

Pantalla principal, con cabecera de fecha y hora. **Cada widget abre su propia gráfica.**

- **Brújula**: dirección del viento con flecha y grados (en el boceto, 230°), nudos medios y racha máxima en el centro ("14 nudos / 29 máx"), arco con la "ventana" de la cometa y marca del sol.
- **Termómetro**: aire (30 °C) y agua (15 °C), más humedad (50 %). Hecho: escala con números; el tubo va de la mínima a la máxima de siempre (GET /api/records, tabla records que actualiza la tarea diaria), con marcas de hoy y de récord.
- **Barra de marea**: altura actual (0,7 m) con flecha de subida/bajada, próxima pleamar (20:30, 0,9 m) y bajamar (3:30, −0,8 m).
- **Franja del día**: amanecer y atardecer, horas de luz, hora actual, nubosidad y probabilidad de lluvia, fase de la luna (20 %), caritas de valoración; enlaza a la gráfica del radar de lluvia.
- **Gráfica 24 h**: de la misma hora de ayer a ahora, con media y racha y la medianoche marcada.
- **Olas**: dirección, altura y periodo. La flecha apunta hacia donde van las olas; la línea de arena es la playa (orientada al SSO) y el texto "origen" dice de dónde vienen.
- **Alertas por Telegram**.

- **Idiomas**: español, inglés, francés, alemán y portugués (`i18n.js`). Elige el del navegador, se puede cambiar arriba a la derecha y se recuerda; también `?lang=en`. Para añadir un idioma, copiar el bloque `en` de `i18n.js` y traducirlo.

- **Estadísticas de uso** (para anunciantes): anónimas, sin cookies ni IP ni identificadores. La web envía al ocultarse (sendBeacon a `POST /api/hit`) tiempo a la vista, idioma, aparato, si es app y dominio de origen; el país/región lo pone Cloudflare. Tabla `visits` (migración 0004), 400 días. Resumen PRIVADO en `GET /api/stats?days=` con la clave en la cabecera `X-Stats-Key` (secreto STATS_KEY; así no queda en registros) y página `stats.html` que pide la clave (sin enlace desde la web). `?nostats` en la URL para no contarse uno mismo.
- **PostHog** (se suma a las estadísticas propias): `CONFIG.POSTHOG` en `app.js`, con la clave pública de Javi desde el 1 ene 2027. Sin `KEY` está apagado. Servidor de la UE. Aviso pequeño: hasta que se acepta, visitas y toques anónimos sin guardar nada en el aparato; al aceptar, cookies y grabación de la visita. Se cambia de idea en el pie de página. `RECORD: false` quita el aviso y las grabaciones. En el proyecto de PostHog hay que activar *Enable cookieless tracking* (Settings > Project > Web analytics; si no, descarta las visitas anónimas) y las grabaciones (*Session replay*). Las gráficas (canvas) no salen en las grabaciones. `?nostats` también lo desactiva.
- **Patrocinadores**: `sponsors.json` (enabled, lista con nombre, texto por idioma, url, logo en `sponsors/`, fechas). Apagado por defecto; `?anuncio=1` lo enseña para probar. Cuenta vistas y clics por anunciante.
- **Copia en Cloudflare**: el Worker también sirve la web (assets en `worker/public`, copiados por `tools/copiar-web.sh` en el workflow) en https://punta-umbria-windts.javisanz-984.workers.dev/. Allí la web usa la API de su mismo dominio.
- **Datos para uso comercial** (si se activan anuncios, Open-Meteo deja de ser gratis): AEMET OpenData permite uso comercial gratis citando "Fuente: AEMET" (previsión, cielo, sol, playa con temperatura del agua y oleaje por niveles); Copernicus Marine es gratis también comercial con la frase de atribución (olas, nivel del mar, temperatura del agua). Puertos del Estado pide autorización escrita. Requiere: clave de AEMET y cuenta de Copernicus.

- **UV, lluvia y sensación térmica**: UV de la estación (o previsión) con color de riesgo y lluvia de la estación en la franja del día; sensación térmica calculada en la tarjeta de temperatura.
- **Avisos privados por Telegram** (solo para Javi): cada 15 min el Worker mira si la estación lleva más de 30 min sin enviar (no con el simulador) o si algún sensor tiene batería baja (campos *batt* de Ecowitt, columna `readings.batt_low`, no sale en la API). Secretos TELEGRAM_BOT_TOKEN y TELEGRAM_CHAT_ID en GitHub; lanzando el workflow a mano manda un mensaje de prueba.

## 6. Ideas (backlog)

- Escala **Beaufort**.
- **Valoración del spot tipo estrellas con IA** (viento, dirección, marea, olas, temperatura).
- **Mareas** y **temperatura del agua**.
- **Radar de lluvia** (RainViewer).
- **Modelos de previsión** de viento.
- **Cámaras de la DGT** cercanas.
- **Respaldo con otra web** si la estación falla (detectar "fuera de línea" y mostrar datos de otra fuente).
- **Compartir por WhatsApp**.
- Monetización: **suscripción de 2,95 €/mes** y **publicidad**.

Fuentes candidatas (por verificar antes de usarlas): Open‑Meteo (previsión de viento, y API marina para olas y temperatura
del agua), Puertos del Estado o el Instituto Hidrográfico de la Marina (mareas de Huelva), RainViewer (radar),
cálculo propio de sol y luna en el navegador.

## 7. Más adelante

- **Enlace LoRa** con dos módulos (modelo por confirmar) para llevar los datos desde la estación sin depender del wifi.
- **Hardware DIY** con placa solar y batería.

## 8. Arquitectura propuesta (replanteo del 7 dic 2026)

Pendiente de que Javi elija. Recomendación: **todo en Cloudflare**, sin Supabase.

```
Estación ──POST 5 s──▶ Worker /ingest ──▶ D1 (lecturas brutas 48 h + medias por minuto)
                         │                 ▲
                         │ alertas         │ cron cada 10–15 min: agrega, limpia,
                         ▼                 │ trae Open-Meteo (previsión, olas, agua) y mareas → KV
                      Telegram             │
Web (assets estáticos del mismo Worker, PWA) ──GET /api/now, /api/24h, /api/extra──┘
Sol y luna: calculados en el navegador · Radar: RainViewer directo en el navegador
```

- **Un solo dominio** para web y API: desaparece el problema de CORS.
- **D1** (SQLite): el gratuito permite 100.000 filas escritas y 5 millones leídas al día y 5 GB. La estación escribe ~17.300 al día.
- **KV** solo para datos externos que cambian poco (decenas de escrituras al día, límite 1.000).
- **Respaldo**: si no llega nada de la estación en 2 min, la web muestra el viento del modelo marcado como "modelo".
- **Límite a vigilar**: 100.000 peticiones al día en el Worker gratuito. La estación usa ~17.300; cada visitante que refresca cada 5 s usa 720 por hora. Refrescar visitantes cada 10–15 s, y pasar al plan de 5 $/mes cuando haya público.
- **Suscripción**: más adelante, con Stripe (Payment Links + webhook al Worker) y usuarios en D1.

Qué se conserva: la URL del Worker y el protocolo de la estación, la validación de PASSKEY y de rangos del PR #1, el simulador y el
`index.html` como punto de partida. Qué se descarta: KV para el histórico, GitHub Pages y Supabase (PR #1 quedaría aparcado;
su SQL se adapta a D1).

Alternativa: **Supabase** (PR #1 ya hecho). A favor: Postgres, Auth y Realtime listos para la suscripción. En contra: otro
servicio y claves más, y el gratuito pausa proyectos con poca actividad en 7 días (con la estación escribiendo no debería pasar).

### Autoalojado, Cloudflare o plataformas (7 dic 2026)

Recomendación: **híbrido**. La web propia va en Cloudflare, y la estación además publica en plataformas existentes.

- La pasarela Ecowitt sube **en paralelo** a Ecowitt.net, Weather Underground, Weathercloud y WOW, y a **un solo servidor personalizado**.
- Ese hueco personalizado es para el Worker. El Worker reenvía a **Surfr** (API JSON genérica o protocolo Ecowitt) y a
  **Windguru** si se quiere más visibilidad entre kiters.
- **Ecowitt.net** activado: guarda un histórico gratis, tiene app y API, y sirve de respaldo si falla el Worker.
- Si falla la propia estación, el respaldo es el modelo (Open-Meteo) u otra estación cercana.

| Opción | A favor | En contra |
|---|---|---|
| Autoalojado (Raspberry o VPS con weewx/Meteobridge) | Control total, sin límites de plan, la VPS ya está pagada | Mantenimiento, copias, seguridad y caídas a cargo de Javi; con la Raspberry en casa, depende de su conexión |
| Cloudflare propio | 0 € al principio, sin servidor que mantener, diseño y suscripción propios | Límites del plan gratuito |
| Solo plataformas (Surfr, Windguru, WU, Ecowitt.net) | Cero trabajo, comunidad ya hecha | No hay diseño propio, no hay ingresos y los datos quedan en manos de terceros |

**weewx en detalle**: puede recibir los datos de dos maneras.
- Con el driver **interceptor**, la estación le envía por su hueco de servidor personalizado. Puede correr en la VPS.
- Con el driver **GW1000** (API local de Ecowitt), weewx consulta la pasarela por la red local. Necesita una Raspberry en la misma wifi que la estación.

weewx guarda en SQLite y reenvía con sus subidores a WU, Windy, WOW o AWEKAS, y a Surfr usando el subidor de WU. Genera una web estática
con skins (Belchertown permite tiempo real por MQTT), pero el diseño del boceto habría que hacerlo igualmente como frontend
propio, leyendo los datos de weewx. Encaja si se quiere un "concentrador" propio en la VPS. A cambio, es un servidor más que mantener, y
la web pública seguiría yendo mejor en Cloudflare.

**Opciones de la página de Surfr aplicadas a la WTH3-Halley (como WH2650):**

| Opción | ¿Sirve? | Nota |
|---|---|---|
| Ecowitt custom server directo a Surfr | Sí | Gasta el único hueco personalizado; la web propia se quedaría sin datos |
| Weather Underground (Surfr lee con tu API key) | **Sí, la mejor** | La estación ya sube a WU de serie; no gasta el hueco personalizado |
| clientraw.txt / JSON publicado | Sí | El Worker publica un JSON y Surfr lo lee una vez por minuto |
| JSON API genérica | Sí | El Worker reenvía cada dato a Surfr por POST |
| weewx / Meteobridge / WeatherDisplay | Posible | Requieren servidor o equipo intermedio; Meteobridge y WeatherDisplay son de pago |
| Windguru upload | Posible | Vía Worker o weewx, con su token |
| Tempest, Davis | No | Son otro hardware |

**Recomendación final**: estación → WU + Ecowitt.net (nativo) y hueco personalizado → Worker propio. Surfr lee de WU.
Así no hace falta ningún servidor intermedio. weewx o Meteobridge solo si algún día hay que reenviar a muchos sitios.

El autoalojado tendría sentido más adelante para la parte de LoRa y el hardware DIY, o para reenviar a varios servidores (con weewx o FOSHKplugin en la VPS).

## 9. Hoja de ruta propuesta

1. **Base fiable**: almacenamiento definitivo (D1 o Supabase, ver §8), Worker seguro desplegado, estación real enviando.
2. **Datos útiles**: gráfica 24 h agregada con dirección, Beaufort, aviso de estación caída con respaldo.
3. **Rediseño según boceto**: brújula, termómetro, marea, franja del día, olas; cada widget con su gráfica. PWA.
4. **Fuentes externas**: mareas, agua, olas, radar, modelos, cámaras.
5. **Comunidad y alertas**: Telegram, compartir por WhatsApp, valoración con IA.
6. **Producto**: nombre y dominio, suscripción y publicidad.
7. **Hardware**: LoRa, solar y batería.

## 10. Archivos de referencia

| Archivo | Rama |
|---|---|
| `punta-umbria-wind.ts`, `index.html`, `Simulador estacion.ps1`, `data.json`, `history.json` | `main` (versión KV, la desplegada) |
| `worker.js`, `supabase.sql`, `wrangler.toml`, `README.md`, `index.html` rediseñado | `supabase-migration` (PR #1) |
| `docs/boceto.jpg` | boceto a mano (copia reducida del original `boceto.png` del zip) |
