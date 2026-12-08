"""Tarea diaria: previsión del mar de Copernicus Marine (modelo IBI, ~3 km) para Punta Umbría.

Saca olas (altura, dirección de origen, periodo de pico), temperatura del agua y nivel del mar (marea)
cada hora, de ayer a dentro de 3 días, en el punto de mar más cercano. Escribe un .sql que guarda el
resultado en la tabla extdata de D1. Usuario y contraseña en COPERNICUSMARINE_SERVICE_USERNAME/PASSWORD.
Fuente obligatoria al mostrarlo: "E.U. Copernicus Marine Service Information".
"""
import datetime as dt
import json
import math
import sys
from zoneinfo import ZoneInfo

import copernicusmarine as cm

LAT, LON, TZ = 37.17, -6.96, ZoneInfo('Europe/Madrid')
WAVES = ('cmems_mod_ibi_wav_anfc_0.027deg_PT1H-i', {'VHM0': 'wave_height', 'VMDR': 'wave_direction', 'VTPK': 'wave_period'})
PHYS = ('cmems_mod_ibi_phy_anfc_0.027deg-2D_PT1H-m', {'thetao': 'sea_surface_temperature', 'zos': 'sea_level_height_msl'})

now = dt.datetime.now(dt.timezone.utc).replace(minute=0, second=0, microsecond=0)
START, END = now - dt.timedelta(days=1), now + dt.timedelta(days=3)


def nearest_sea(da):
    """Punto con datos (mar) más cercano a la playa."""
    first = da.isel(time=0)
    best = None
    for la in first.latitude.values:
        for lo in first.longitude.values:
            if math.isnan(float(first.sel(latitude=la, longitude=lo))):
                continue
            d = (la - LAT) ** 2 + ((lo - LON) * math.cos(math.radians(LAT))) ** 2
            if best is None or d < best[0]:
                best = (d, la, lo)
    return best


def fetch(dataset_id, names):
    ds = cm.open_dataset(dataset_id=dataset_id,
                         minimum_longitude=LON - 0.12, maximum_longitude=LON + 0.12,
                         minimum_latitude=LAT - 0.15, maximum_latitude=LAT + 0.05,
                         start_datetime=START.strftime('%Y-%m-%dT%H:%M:%S'), end_datetime=END.strftime('%Y-%m-%dT%H:%M:%S'))
    if 'depth' in ds.dims:
        ds = ds.isel(depth=0)
    print(dataset_id, 'variables:', list(ds.data_vars))
    got = {k: v for k, v in names.items() if k in ds.data_vars}
    if not got:
        return {}, None
    best = nearest_sea(ds[next(iter(got))])
    if not best:
        return {}, None
    _, la, lo = best
    p = ds.sel(latitude=la, longitude=lo)
    out = {}
    for var, key in got.items():
        out[key] = {}
        for t, v in zip(p.time.values, p[var].values):
            v = float(v)
            if math.isnan(v):
                continue
            utc = dt.datetime.fromtimestamp(int(t.astype('datetime64[s]').astype(int)), dt.timezone.utc)
            out[key][utc.astimezone(TZ).strftime('%Y-%m-%dT%H:00')] = v
    return out, (round(float(la), 4), round(float(lo), 4))


series, points = {}, {}
for dataset_id, names in (WAVES, PHYS):
    try:
        s, pt = fetch(dataset_id, names)
        series.update(s)
        if pt:
            points[dataset_id] = pt
    except Exception as e:  # que un producto caído no tumbe el otro
        print('::warning::', dataset_id, e)

if not series:
    sys.exit('::error::Copernicus no devolvió datos')

times = sorted({t for s in series.values() for t in s})
dec = {'wave_height': 2, 'wave_direction': 0, 'wave_period': 1, 'sea_surface_temperature': 1, 'sea_level_height_msl': 2}
data = {'source': 'E.U. Copernicus Marine Service Information', 'points': points, 'time': times}
for key, s in series.items():
    data[key] = [round(s[t], dec[key]) if t in s else None for t in times]
for key in series:
    print(key, len([v for v in data[key] if v is not None]), 'horas')

txt = json.dumps(data, separators=(',', ':')).replace("'", "''")
with open(sys.argv[1] if len(sys.argv) > 1 else 'copernicus.sql', 'w') as f:
    f.write(f"INSERT OR REPLACE INTO extdata (key, json, updated) VALUES ('copernicus', '{txt}', {int(now.timestamp() * 1000)});\n")
