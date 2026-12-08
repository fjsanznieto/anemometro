# Fondos de mapa guardados en la web

Si estos ficheros existen, la web los usa en vez de pedir el satélite de Esri cada vez.

- `costa.jpg` (1024×1024): fondo de la brújula y de la tarjeta de olas. 20,8 km de lado centrado en Punta Umbría.
  Ortofoto PNOA, licencia CC BY 4.0: «PNOA cedido por © Instituto Geográfico Nacional».
  https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=OI.OrthoimageCoverage&STYLES=&CRS=EPSG:3857&BBOX=-787856,4449757,-761711,4475902&WIDTH=1024&HEIGHT=1024&FORMAT=image/jpeg
- `radar.jpg` (1024×1024): fondo del radar de lluvia, unos 250 km alrededor.
  Sentinel-2 cloudless 2016 de EOX, licencia CC BY 4.0: «Sentinel-2 cloudless – https://s2maps.eu by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016)».
  https://tiles.maps.eox.at/wms?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=s2cloudless&STYLES=&SRS=EPSG:3857&BBOX=-931327,4306286,-618241,4619372&WIDTH=1024&HEIGHT=1024&FORMAT=image/jpeg

Si cambia la ubicación (CONFIG.LAT/LON) hay que regenerarlos.
