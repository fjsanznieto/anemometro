# Servidor de datos (Cloudflare Worker + D1)

Recibe los datos de la estación y se los da a la web.

- **Recibe**: `POST` en cualquier ruta, formato Ecowitt. Solo acepta datos con la `PASSKEY` correcta (secreto `STATION_PASSKEY`).
- **Entrega** (solo a las webs de `ALLOWED_ORIGINS`):
  - `GET /api/now`: último dato (nudos, °C, hPa, mm) y si la estación está en línea (dato de hace menos de 2 min).
  - `GET /api/24h`: medias por minuto de las últimas 24 h. `?step=5` agrupa de 5 en 5 minutos.
  - `GET /api/history?from=&to=`: medias por minuto entre dos fechas (ms UTC), hasta 7 días por consulta.
- **Guarda** en D1: lecturas brutas durante 48 h y medias por minuto para siempre (viento medio y máximo, racha, dirección media, temperatura, humedad, presión, UV, lluvia).

## Probar en local

```sh
cd worker
npm install
echo "STATION_PASSKEY=PRUEBA" > .dev.vars
npm run db:local
npm run dev            # http://localhost:8787
npm test
```

Y en otra ventana: `.\"Simulador estacion.ps1" -Url http://localhost:8787/ -PassKey PRUEBA`

## Publicación

Al mergear en `main`, GitHub Actions crea las tablas y publica el Worker. Necesita en GitHub
(Settings → Secrets and variables → Actions): `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` y `STATION_PASSKEY`,
y el `database_id` de D1 en `wrangler.toml`.

La PASSKEY la pone la propia estación (no se elige). Si no se conoce: publicar sin ella, mirar en Cloudflare →
Workers → punta-umbria-windts → Logs el aviso "PASSKEY no válida recibida: ..." y copiar ese valor al secreto.
