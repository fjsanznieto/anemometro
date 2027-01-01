// Textos de la web en varios idiomas. Para añadir uno: copia el bloque 'en', tradúcelo y añádelo a LANGS.
'use strict';

const LANGS = { es: 'Español', en: 'English', fr: 'Français', de: 'Deutsch', pt: 'Português' };
const LOCALES = { es: 'es-ES', en: 'en-GB', fr: 'fr-FR', de: 'de-DE', pt: 'pt-PT' };

const STR = {
  es: {
    feelsLike: 'sensación', rainProbTitle: 'Probabilidad de lluvia (previsión)', rainTitle: 'Lluvia medida por la estación hoy', uvTitle: 'Índice UV', raining: 'lloviendo',
    sponsor: 'Patrocinador', statsLink: 'Estadísticas de uso', privacy: 'Estadísticas anónimas, sin cookies',
    privacyRec: 'Grabación de uso activada, con cookies', consentChange: 'Cambiar', consentTitle: 'Permiso para grabar el uso', consentText: '¿Nos dejas grabar cómo usas la web para mejorarla? Usa cookies y lo guarda PostHog. Si no, solo medimos visitas y toques de forma anónima.', consentYes: 'Aceptar', consentNo: 'No, gracias',
    pageTitle: 'Viento Punta Umbría',
    pageDesc: 'Viento en tiempo real en Punta Umbría: nudos, racha, dirección, marea, agua y olas.',
    connecting: 'Conectando…', live: 'En vivo', test: 'PRUEBA', model: 'Modelo', modelLower: 'modelo', noData: 'Sin datos',
    stationReview: 'estación en revisión', stationNoData: 'estación sin datos desde {t}',
    testBanner: 'Datos falsos. TEST', modelBanner: 'Estación desconectada · datos de previsión, no medidos', modelBannerSince: '(sin datos desde {t})',
    wind: 'Viento', heatTitle: 'Mapa de calor de la última hora: cuanto más intenso, más tiempo ha soplado de ahí; el color es la fuerza media',
    knots: 'nudos', gust: 'racha', max: 'máx', kiteTitle: 'Condiciones para kite',
    gustWarn: 'Dato a revisar: la racha es menor que la media',
    temperature: 'Temperatura', temperatures: 'Temperaturas', recMax: 'Máxima de siempre', recMin: 'Mínima de siempre', todayMax: 'Máxima de hoy', todayMin: 'Mínima de hoy',
    actsTitle: '¿Para qué es buen momento?', radarNow: 'Radar (última hora)', radarFc: 'Previsión AEMET', radarSrc: 'Radar: RainViewer', harmSrc: 'Lluvia prevista en 1 h: AEMET (HARMONIE-AROME)', forecastShort: 'previsión', nightDrink: 'A tomar algo', nightSleep: 'A dormir', nightAll: 'No hay luz: ni kite, ni surf, ni SUP, ni playa.', nightRise: 'Amanece a las {t}', nightIf: 'Cuando haya luz, con este viento:', gKite: 'Ideal: 13 a 24 kn desde el mar o de lado. Peligroso con viento de tierra o más de 31 kn.', gBeach: 'Ideal: menos de 12 kn, sin lluvia y más de 18 °C.', gSup: 'Ideal: menos de 5 kn y olas de menos de 30 cm. Cuidado con el viento de tierra.', actsNote: 'Se calcula con el viento medido ahora, la temperatura, la lluvia y las olas.',
    cams: '📷 Cámaras ›', today: 'hoy', rec: 'réc.', air: 'aire', water: 'agua', humidity: 'humedad', pressure: 'presión', tHot: 'Mucho calor: agua, sombra y crema', tCold: 'Frío para playa', tColdWater: 'Agua fría: neopreno gordo', sunWord: 'Sol', uvWords: ['suave', 'moderado', 'fuerte', 'muy fuerte', 'extremo'], uvAdvice: ['no hace falta protección', 'crema y gorra a mediodía', 'crema, gorra y sombra a mediodía', 'evita el sol de 12 a 17 h', 'evita el sol a mediodía, quema en minutos'], skyGroup: 'Sol y nubes', cloudsTitle: 'Cielo cubierto de nubes (previsión)', moonTitle: 'Luna iluminada', rainRadar: 'Lluvia prevista ›', rainRadarTitle: 'Lluvia prevista (AEMET)', pStable: 'estable', pRise: 'mejora', pFall: 'empeora', pFallFast: 'cambio fuerte', weatherWord: 'Tiempo', in3h: 'en 3 h', pressHelp: 'Si la presión baja rápido suele llegar viento o mal tiempo; si sube, tiempo más estable.', 
    tide: 'Marea', approx: 'aprox.', highTide: 'pleamar', lowTide: 'bajamar', tideHi: 'P', tideLo: 'B', nowWord: 'Ahora', rising: '↑ sube', falling: '↓ baja',
    day: 'Día', sunrise: 'Amanecer', sunset: 'Atardecer',
    daylightLeft: 'quedan <b>{d}</b> de luz', sunriseIn: 'amanece en <b>{d}</b>', night: 'de noche', daylightTotal: '{d} de luz en total hoy',
    cTrend: 'Tendencia del viento: última hora', cFc: 'Viento previsto dentro de 1 hora', cTide: 'Marea ahora: sube o baja y altura', cLight: 'Luz que queda (o lo que falta para amanecer)',
    last24: 'Viento de las últimas 24 h', last24Long: 'Últimas 24 horas', mean: 'media',
    waves: 'Olas', wavesAria: 'La flecha indica hacia dónde van las olas; de fondo, el mapa de Punta Umbría',
    wavesTitle: 'La flecha va hacia donde van las olas. De fondo, el mapa de Punta Umbría.',
    height: 'altura', period: 'periodo', origin: 'origen',
    share: 'Compartir por WhatsApp',
    footer: 'Estación propia en Punta Umbría · Previsión: AEMET · Mar: E.U. Copernicus Marine Service Information (modelos, no aptos para navegación)',
    close: 'Cerrar', language: 'Idioma',
    shareWind: '{w} kn (racha {g}) del {d}', shareFc: 'En 1 h: {f} kn', shareNow: 'Punta Umbría ahora: {w} nudos, racha {g}, {d}.', shareGeneric: 'Viento en Punta Umbría:',
    chMean: 'Media', chGust: 'Racha', chDir: 'Dirección', chAir: 'Aire', chWater: 'Agua', chLevel: 'Nivel', chHeight: 'Altura',
    chClouds: 'Nubes %', chRain: 'Lluvia %', chWindFc: 'Viento previsto',
    dWind: 'Viento · últimas 24 h y previsión', dTemp: 'Temperatura del aire · últimas 24 h', dTide: 'Marea · hoy y mañana (modelo)',
    dWaves: 'Olas · hoy y mañana (modelo)', dSky: 'Nubes y lluvia previstas · hoy y mañana', yKnots: 'nudos', ySky: '%',
    beaufort: ['Calma', 'Ventolina', 'Flojito', 'Flojo', 'Bonancible', 'Fresquito', 'Fresco', 'Frescachón', 'Temporal', 'Temporal fuerte', 'Temporal duro', 'Temporal muy duro', 'Huracán'],
    sectors: ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'],
    shoreOn: 'De frente desde el mar hacia la playa', shoreSideOn: 'Del mar, en diagonal hacia la playa', shoreSide: 'Paralelo a la orilla',
    shoreSideOff: 'De tierra, en diagonal hacia el mar: cuidado', shoreOff: 'De tierra hacia el mar: peligroso',
    act_kite: 'Kite', act_beach: 'Playa', act_surf: 'Surf', uFlat: 'Sin olas', uBig: 'Olas grandes: solo con experiencia', uWindy: 'Demasiado viento: mar revuelto', uOnshore: 'Viento de mar: olas desordenadas', uGood: 'Buenas olas y viento flojo o de tierra', uSmall: 'Olas pequeñas pero limpias', gSurf: 'Ideal: olas de 0,8 m o más, periodo de 7 s o más y poco viento o de tierra.', sChop: 'Algo de ola: solo con experiencia', sSmallWaves: 'Bien, con un poco de ola', act_sup: 'SUP', bRain: 'Probable lluvia', bWindy: 'Mucho viento: vuela la arena', bBreezy: 'Viento molesto: busca resguardo', bCool: 'Fresco para playa', bUv: 'Buen día, protégete del sol (UV muy alto)', bGood: 'Buen día de playa', sOffshore: 'Viento de tierra: te aleja de la orilla', sTooWindy: 'Demasiado viento para SUP', sWaves: 'Mucha ola para SUP', sExpert: 'Viento justo: solo con experiencia', sOk: 'Bien, con algo de viento', sFlat: 'Agua tranquila, ideal para SUP', kTooStrong: 'Peligroso: demasiado viento', kOffshore: 'Viento de tierra: peligroso', kLight: 'Poco viento', kGusty: 'Muy racheado',
    kMarginal: 'Justo: cometa grande o foil', kGood: '¡Buenas condiciones!', kStrong: 'Fuerte: solo expertos',
  },
  en: {
    feelsLike: 'feels like', rainProbTitle: 'Chance of rain (forecast)', rainTitle: 'Rain measured by the station today', uvTitle: 'UV index', raining: 'raining',
    sponsor: 'Sponsor', statsLink: 'Usage statistics', privacy: 'Anonymous statistics, no cookies',
    privacyRec: 'Usage recording on, with cookies', consentChange: 'Change', consentTitle: 'Permission to record usage', consentText: 'May we record how you use this site to improve it? It uses cookies and is stored by PostHog. Otherwise we only measure visits and taps anonymously.', consentYes: 'Accept', consentNo: 'No, thanks',
    pageTitle: 'Punta Umbría wind',
    pageDesc: 'Live wind in Punta Umbría: knots, gusts, direction, tide, water and waves.',
    connecting: 'Connecting…', live: 'Live', test: 'TEST', model: 'Model', modelLower: 'model', noData: 'No data',
    stationReview: 'station under review', stationNoData: 'no station data since {t}',
    testBanner: 'Fake data. TEST', modelBanner: 'Station offline · forecast data, not measured', modelBannerSince: '(no data since {t})',
    wind: 'Wind', heatTitle: 'Last hour heatmap: the stronger the colour, the longer the wind blew from there; the colour is the average strength',
    knots: 'knots', gust: 'gust', max: 'max', kiteTitle: 'Kite conditions',
    gustWarn: 'Check this value: the gust is lower than the average',
    temperature: 'Temperature', temperatures: 'Temperatures', recMax: 'All-time high', recMin: 'All-time low', todayMax: "Today's high", todayMin: "Today's low",
    actsTitle: 'What is it good for right now?', radarNow: 'Radar (last hour)', radarFc: 'AEMET forecast', radarSrc: 'Radar: RainViewer', harmSrc: 'Forecast rain in 1 h: AEMET (HARMONIE-AROME)', forecastShort: 'forecast', nightDrink: 'Time for a drink', nightSleep: 'Time to sleep', nightAll: 'No daylight: no kite, surf, SUP or beach.', nightRise: 'Sunrise at {t}', nightIf: 'Once it is light, with this wind:', gKite: 'Ideal: 13 to 24 kn from the sea or cross-shore. Dangerous with offshore wind or over 31 kn.', gBeach: 'Ideal: under 12 kn, no rain and over 18 °C.', gSup: 'Ideal: under 5 kn and waves under 30 cm. Watch out for offshore wind.', actsNote: 'Based on the wind measured now, temperature, rain and waves.',
    cams: '📷 Webcams ›', today: 'today', rec: 'rec.', air: 'air', water: 'water', humidity: 'humidity', pressure: 'pressure', tHot: 'Very hot: water, shade and sunscreen', tCold: 'Cold for the beach', tColdWater: 'Cold water: thick wetsuit', sunWord: 'Sun', uvWords: ['low', 'moderate', 'strong', 'very strong', 'extreme'], uvAdvice: ['no protection needed', 'sunscreen and a hat at midday', 'sunscreen, hat and shade at midday', 'avoid the sun from 12 to 5 pm', 'avoid the midday sun, you burn in minutes'], skyGroup: 'Sun and clouds', cloudsTitle: 'Cloud cover (forecast)', moonTitle: 'Moon illuminated', rainRadar: 'Rain forecast ›', rainRadarTitle: 'Rain forecast (AEMET)', pStable: 'steady', pRise: 'improving', pFall: 'worsening', pFallFast: 'big change', weatherWord: 'Weather', in3h: 'in 3 h', pressHelp: 'A fast pressure drop usually brings wind or bad weather; rising pressure means more settled weather.', 
    tide: 'Tide', approx: 'approx.', highTide: 'high tide', lowTide: 'low tide', tideHi: 'H', tideLo: 'L', nowWord: 'Now', rising: '↑ rising', falling: '↓ falling',
    day: 'Day', sunrise: 'Sunrise', sunset: 'Sunset',
    daylightLeft: '<b>{d}</b> of daylight left', sunriseIn: 'sunrise in <b>{d}</b>', night: 'night', daylightTotal: '{d} of daylight today',
    cTrend: 'Wind trend: last hour', cFc: 'Forecast wind in 1 hour', cTide: 'Tide now: rising or falling and height', cLight: 'Daylight left (or time to sunrise)',
    last24: 'Wind, last 24 h', last24Long: 'Last 24 hours', mean: 'average',
    waves: 'Waves', wavesAria: 'The arrow shows where the waves are going; the background is a map of Punta Umbría',
    wavesTitle: 'The arrow points where the waves are going. The background is a map of Punta Umbría.',
    height: 'height', period: 'period', origin: 'from',
    share: 'Share on WhatsApp',
    footer: 'Our own station in Punta Umbría · Forecast: AEMET · Sea: E.U. Copernicus Marine Service Information (models, not for navigation)',
    close: 'Close', language: 'Language',
    shareWind: '{w} kn (gusts {g}) from {d}', shareFc: 'In 1 h: {f} kn', shareNow: 'Punta Umbría now: {w} knots, gusts {g}, {d}.', shareGeneric: 'Wind in Punta Umbría:',
    chMean: 'Average', chGust: 'Gust', chDir: 'Direction', chAir: 'Air', chWater: 'Water', chLevel: 'Level', chHeight: 'Height',
    chClouds: 'Clouds %', chRain: 'Rain %', chWindFc: 'Forecast wind',
    dWind: 'Wind · last 24 h and forecast', dTemp: 'Air temperature · last 24 h', dTide: 'Tide · today and tomorrow (model)',
    dWaves: 'Waves · today and tomorrow (model)', dSky: 'Forecast clouds and rain · today and tomorrow', yKnots: 'knots', ySky: '%',
    beaufort: ['Calm', 'Light air', 'Light breeze', 'Gentle breeze', 'Moderate breeze', 'Fresh breeze', 'Strong breeze', 'Near gale', 'Gale', 'Strong gale', 'Storm', 'Violent storm', 'Hurricane'],
    sectors: ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'],
    shoreOn: 'Straight in from the sea onto the beach', shoreSideOn: 'From the sea, at an angle onto the beach', shoreSide: 'Parallel to the shore',
    shoreSideOff: 'From land, at an angle out to sea: careful', shoreOff: 'From land out to sea: dangerous',
    act_kite: 'Kite', act_beach: 'Beach', act_surf: 'Surf', uFlat: 'No waves', uBig: 'Big waves: experienced only', uWindy: 'Too windy: choppy sea', uOnshore: 'Onshore wind: messy waves', uGood: 'Good waves and light or offshore wind', uSmall: 'Small but clean waves', gSurf: 'Ideal: waves of 0.8 m or more, period 7 s or more and light or offshore wind.', sChop: 'Some waves: experienced only', sSmallWaves: 'Fine, a few small waves', act_sup: 'SUP', bRain: 'Rain likely', bWindy: 'Very windy: blowing sand', bBreezy: 'Annoying wind: find shelter', bCool: 'Cool for the beach', bUv: 'Nice day, protect yourself from the sun (very high UV)', bGood: 'Good beach day', sOffshore: 'Offshore wind: pushes you away from shore', sTooWindy: 'Too windy for SUP', sWaves: 'Too many waves for SUP', sExpert: 'Borderline wind: experienced only', sOk: 'Fine, a bit of wind', sFlat: 'Calm water, perfect for SUP', kTooStrong: 'Dangerous: too much wind', kOffshore: 'Offshore wind: dangerous', kLight: 'Not enough wind', kGusty: 'Very gusty',
    kMarginal: 'Marginal: big kite or foil', kGood: 'Good conditions!', kStrong: 'Strong: experts only',
  },
  fr: {
    feelsLike: 'ressenti', rainProbTitle: 'Probabilité de pluie (prévision)', rainTitle: 'Pluie mesurée par la station aujourd’hui', uvTitle: 'Indice UV', raining: 'il pleut',
    sponsor: 'Sponsor', statsLink: 'Statistiques d’utilisation', privacy: 'Statistiques anonymes, sans cookies',
    privacyRec: 'Enregistrement activé, avec cookies', consentChange: 'Modifier', consentTitle: 'Autorisation d’enregistrement', consentText: 'Pouvons-nous enregistrer votre utilisation du site pour l’améliorer ? Cela utilise des cookies et PostHog conserve les données. Sinon, nous mesurons seulement les visites et les clics de façon anonyme.', consentYes: 'Accepter', consentNo: 'Non, merci',
    pageTitle: 'Vent à Punta Umbría',
    pageDesc: 'Vent en temps réel à Punta Umbría : nœuds, rafales, direction, marée, eau et vagues.',
    connecting: 'Connexion…', live: 'En direct', test: 'TEST', model: 'Modèle', modelLower: 'modèle', noData: 'Pas de données',
    stationReview: 'station en vérification', stationNoData: 'pas de données de la station depuis {t}',
    testBanner: 'Fausses données. TEST', modelBanner: 'Station déconnectée · données de prévision, non mesurées', modelBannerSince: '(sans données depuis {t})',
    wind: 'Vent', heatTitle: 'Carte de chaleur de la dernière heure : plus c’est intense, plus le vent a soufflé de là ; la couleur est la force moyenne',
    knots: 'nœuds', gust: 'rafale', max: 'max', kiteTitle: 'Conditions pour le kite',
    gustWarn: 'Valeur à vérifier : la rafale est inférieure à la moyenne',
    temperature: 'Température', temperatures: 'Températures', recMax: 'Record de chaleur', recMin: 'Record de froid', todayMax: 'Max du jour', todayMin: 'Min du jour',
    actsTitle: 'C’est le bon moment pour quoi ?', radarNow: 'Radar (dernière heure)', radarFc: 'Prévision AEMET', radarSrc: 'Radar : RainViewer', harmSrc: 'Pluie prévue en 1 h : AEMET (HARMONIE-AROME)', forecastShort: 'prévision', nightDrink: 'L’heure de boire un verre', nightSleep: 'L’heure de dormir', nightAll: 'Il fait nuit : ni kite, ni surf, ni SUP, ni plage.', nightRise: 'Lever du soleil à {t}', nightIf: 'Quand il fera jour, avec ce vent :', gKite: 'Idéal : 13 à 24 nœuds de mer ou de travers. Dangereux avec vent de terre ou plus de 31 nœuds.', gBeach: 'Idéal : moins de 12 nœuds, sans pluie et plus de 18 °C.', gSup: 'Idéal : moins de 5 nœuds et vagues de moins de 30 cm. Attention au vent de terre.', actsNote: 'Calculé avec le vent mesuré maintenant, la température, la pluie et les vagues.',
    cams: '📷 Webcams ›', today: 'auj.', rec: 'rec.', air: 'air', water: 'eau', humidity: 'humidité', pressure: 'pression', tHot: 'Très chaud : eau, ombre et crème', tCold: 'Froid pour la plage', tColdWater: 'Eau froide : combinaison épaisse', sunWord: 'Soleil', uvWords: ['faible', 'modéré', 'fort', 'très fort', 'extrême'], uvAdvice: ['pas de protection nécessaire', 'crème et casquette à midi', 'crème, casquette et ombre à midi', 'évitez le soleil de 12 h à 17 h', 'évitez le soleil à midi, on brûle en quelques minutes'], skyGroup: 'Soleil et nuages', cloudsTitle: 'Couverture nuageuse (prévision)', moonTitle: 'Lune éclairée', rainRadar: 'Pluie prévue ›', rainRadarTitle: 'Pluie prévue (AEMET)', pStable: 'stable', pRise: 's’améliore', pFall: 'se dégrade', pFallFast: 'gros changement', weatherWord: 'Temps', in3h: 'en 3 h', pressHelp: 'Une baisse rapide de la pression annonce souvent du vent ou du mauvais temps ; une hausse, un temps plus stable.', 
    tide: 'Marée', approx: 'approx.', highTide: 'pleine mer', lowTide: 'basse mer', tideHi: 'PM', tideLo: 'BM', nowWord: 'Maintenant', rising: '↑ monte', falling: '↓ descend',
    day: 'Jour', sunrise: 'Lever du soleil', sunset: 'Coucher du soleil',
    daylightLeft: 'encore <b>{d}</b> de jour', sunriseIn: 'lever du soleil dans <b>{d}</b>', night: 'nuit', daylightTotal: '{d} de jour aujourd’hui',
    cTrend: 'Tendance du vent : dernière heure', cFc: 'Vent prévu dans 1 heure', cTide: 'Marée : monte ou descend et hauteur', cLight: 'Jour restant (ou temps avant le lever)',
    last24: 'Vent des dernières 24 h', last24Long: 'Dernières 24 heures', mean: 'moyen',
    waves: 'Vagues', wavesAria: 'La flèche indique où vont les vagues ; en fond, la carte de Punta Umbría',
    wavesTitle: 'La flèche va là où vont les vagues. En fond, la carte de Punta Umbría.',
    height: 'hauteur', period: 'période', origin: 'origine',
    share: 'Partager sur WhatsApp',
    footer: 'Notre propre station à Punta Umbría · Prévisions : AEMET · Mer : E.U. Copernicus Marine Service Information (modèles, pas pour la navigation)',
    close: 'Fermer', language: 'Langue',
    shareWind: '{w} kn (rafales {g}) du {d}', shareFc: 'Dans 1 h : {f} kn', shareNow: 'Punta Umbría maintenant : {w} nœuds, rafales {g}, {d}.', shareGeneric: 'Vent à Punta Umbría :',
    chMean: 'Moyen', chGust: 'Rafale', chDir: 'Direction', chAir: 'Air', chWater: 'Eau', chLevel: 'Niveau', chHeight: 'Hauteur',
    chClouds: 'Nuages %', chRain: 'Pluie %', chWindFc: 'Vent prévu',
    dWind: 'Vent · dernières 24 h et prévision', dTemp: 'Température de l’air · dernières 24 h', dTide: 'Marée · aujourd’hui et demain (modèle)',
    dWaves: 'Vagues · aujourd’hui et demain (modèle)', dSky: 'Nuages et pluie prévus · aujourd’hui et demain', yKnots: 'nœuds', ySky: '%',
    beaufort: ['Calme', 'Très légère brise', 'Légère brise', 'Petite brise', 'Jolie brise', 'Bonne brise', 'Vent frais', 'Grand frais', 'Coup de vent', 'Fort coup de vent', 'Tempête', 'Violente tempête', 'Ouragan'],
    sectors: ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'],
    shoreOn: 'De face, de la mer vers la plage', shoreSideOn: 'De la mer, en diagonale vers la plage', shoreSide: 'Parallèle au rivage',
    shoreSideOff: 'De terre, en diagonale vers le large : prudence', shoreOff: 'De terre vers le large : dangereux',
    act_kite: 'Kite', act_beach: 'Plage', act_surf: 'Surf', uFlat: 'Pas de vagues', uBig: 'Grosses vagues : réservé aux expérimentés', uWindy: 'Trop de vent : mer agitée', uOnshore: 'Vent de mer : vagues désordonnées', uGood: 'Bonnes vagues et vent faible ou de terre', uSmall: 'Petites vagues mais propres', gSurf: 'Idéal : vagues de 0,8 m ou plus, période de 7 s ou plus et vent faible ou de terre.', sChop: 'Un peu de vagues : réservé aux expérimentés', sSmallWaves: 'Bien, avec quelques petites vagues', act_sup: 'SUP', bRain: 'Pluie probable', bWindy: 'Beaucoup de vent : le sable vole', bBreezy: 'Vent gênant : cherchez un abri', bCool: 'Frais pour la plage', bUv: 'Belle journée, protégez-vous du soleil (UV très élevé)', bGood: 'Belle journée de plage', sOffshore: 'Vent de terre : il vous éloigne du rivage', sTooWindy: 'Trop de vent pour le SUP', sWaves: 'Trop de vagues pour le SUP', sExpert: 'Vent limite : réservé aux expérimentés', sOk: 'Bien, un peu de vent', sFlat: 'Eau calme, idéal pour le SUP', kTooStrong: 'Dangereux : trop de vent', kOffshore: 'Vent de terre : dangereux', kLight: 'Pas assez de vent', kGusty: 'Très rafaleux',
    kMarginal: 'Juste : grande aile ou foil', kGood: 'Bonnes conditions !', kStrong: 'Fort : experts seulement',
  },
  de: {
    feelsLike: 'gefühlt', rainProbTitle: 'Regenwahrscheinlichkeit (Vorhersage)', rainTitle: 'Heute von der Station gemessener Regen', uvTitle: 'UV-Index', raining: 'Regen',
    sponsor: 'Sponsor', statsLink: 'Nutzungsstatistik', privacy: 'Anonyme Statistik, ohne Cookies',
    privacyRec: 'Aufzeichnung aktiv, mit Cookies', consentChange: 'Ändern', consentTitle: 'Erlaubnis zur Aufzeichnung', consentText: 'Dürfen wir aufzeichnen, wie du die Website nutzt, um sie zu verbessern? Dabei werden Cookies verwendet und die Daten bei PostHog gespeichert. Sonst messen wir Besuche und Klicks nur anonym.', consentYes: 'Akzeptieren', consentNo: 'Nein, danke',
    pageTitle: 'Wind in Punta Umbría',
    pageDesc: 'Live-Wind in Punta Umbría: Knoten, Böen, Richtung, Gezeiten, Wasser und Wellen.',
    connecting: 'Verbinde…', live: 'Live', test: 'TEST', model: 'Modell', modelLower: 'Modell', noData: 'Keine Daten',
    stationReview: 'Station wird geprüft', stationNoData: 'keine Stationsdaten seit {t}',
    testBanner: 'Falsche Daten. TEST', modelBanner: 'Station offline · Vorhersagedaten, nicht gemessen', modelBannerSince: '(keine Daten seit {t})',
    wind: 'Wind', heatTitle: 'Heatmap der letzten Stunde: je kräftiger, desto länger kam der Wind von dort; die Farbe ist die mittlere Stärke',
    knots: 'Knoten', gust: 'Böe', max: 'max', kiteTitle: 'Kite-Bedingungen',
    gustWarn: 'Wert prüfen: die Böe ist niedriger als das Mittel',
    temperature: 'Temperatur', temperatures: 'Temperaturen', recMax: 'Allzeithoch', recMin: 'Allzeittief', todayMax: 'Heute max.', todayMin: 'Heute min.',
    actsTitle: 'Wofür ist es jetzt gut?', radarNow: 'Radar (letzte Stunde)', radarFc: 'AEMET-Vorhersage', radarSrc: 'Radar: RainViewer', harmSrc: 'Vorhergesagter Regen in 1 h: AEMET (HARMONIE-AROME)', forecastShort: 'Vorhersage', nightDrink: 'Zeit für einen Drink', nightSleep: 'Zeit zu schlafen', nightAll: 'Kein Tageslicht: weder Kite noch Surf, SUP oder Strand.', nightRise: 'Sonnenaufgang um {t}', nightIf: 'Bei Tageslicht, mit diesem Wind:', gKite: 'Ideal: 13 bis 24 kn vom Meer oder seitlich. Gefährlich bei ablandigem Wind oder über 31 kn.', gBeach: 'Ideal: unter 12 kn, kein Regen und über 18 °C.', gSup: 'Ideal: unter 5 kn und Wellen unter 30 cm. Vorsicht bei ablandigem Wind.', actsNote: 'Berechnet aus dem jetzt gemessenen Wind, Temperatur, Regen und Wellen.',
    cams: '📷 Webcams ›', today: 'heute', rec: 'Rek.', air: 'Luft', water: 'Wasser', humidity: 'Feuchte', pressure: 'Luftdruck', tHot: 'Sehr heiß: Wasser, Schatten, Sonnencreme', tCold: 'Kalt für den Strand', tColdWater: 'Kaltes Wasser: dicker Neopren', sunWord: 'Sonne', uvWords: ['schwach', 'mäßig', 'stark', 'sehr stark', 'extrem'], uvAdvice: ['kein Schutz nötig', 'Sonnencreme und Mütze mittags', 'Sonnencreme, Mütze und Schatten mittags', 'Sonne von 12 bis 17 Uhr meiden', 'Mittagssonne meiden, Sonnenbrand in Minuten'], skyGroup: 'Sonne und Wolken', cloudsTitle: 'Bewölkung (Vorhersage)', moonTitle: 'Mond beleuchtet', rainRadar: 'Regenvorhersage ›', rainRadarTitle: 'Regenvorhersage (AEMET)', pStable: 'stabil', pRise: 'bessert sich', pFall: 'verschlechtert sich', pFallFast: 'starker Wechsel', weatherWord: 'Wetter', in3h: 'in 3 h', pressHelp: 'Schnell fallender Luftdruck bringt meist Wind oder schlechtes Wetter; steigender Druck stabileres Wetter.', 
    tide: 'Gezeiten', approx: 'ca.', highTide: 'Hochwasser', lowTide: 'Niedrigwasser', tideHi: 'HW', tideLo: 'NW', nowWord: 'Jetzt', rising: '↑ steigt', falling: '↓ fällt',
    day: 'Tag', sunrise: 'Sonnenaufgang', sunset: 'Sonnenuntergang',
    daylightLeft: 'noch <b>{d}</b> Tageslicht', sunriseIn: 'Sonnenaufgang in <b>{d}</b>', night: 'Nacht', daylightTotal: '{d} Tageslicht heute',
    cTrend: 'Windtrend: letzte Stunde', cFc: 'Vorhergesagter Wind in 1 Stunde', cTide: 'Gezeiten: steigend oder fallend und Höhe', cLight: 'Verbleibendes Tageslicht (oder Zeit bis Sonnenaufgang)',
    last24: 'Wind der letzten 24 h', last24Long: 'Letzte 24 Stunden', mean: 'Mittel',
    waves: 'Wellen', wavesAria: 'Der Pfeil zeigt, wohin die Wellen laufen; im Hintergrund die Karte von Punta Umbría',
    wavesTitle: 'Der Pfeil zeigt, wohin die Wellen laufen. Im Hintergrund die Karte von Punta Umbría.',
    height: 'Höhe', period: 'Periode', origin: 'aus',
    share: 'Per WhatsApp teilen',
    footer: 'Eigene Station in Punta Umbría · Vorhersage: AEMET · Meer: E.U. Copernicus Marine Service Information (Modelle, nicht für die Navigation)',
    close: 'Schließen', language: 'Sprache',
    shareWind: '{w} kn (Böen {g}) aus {d}', shareFc: 'In 1 Std: {f} kn', shareNow: 'Punta Umbría jetzt: {w} Knoten, Böen {g}, {d}.', shareGeneric: 'Wind in Punta Umbría:',
    chMean: 'Mittel', chGust: 'Böe', chDir: 'Richtung', chAir: 'Luft', chWater: 'Wasser', chLevel: 'Pegel', chHeight: 'Höhe',
    chClouds: 'Wolken %', chRain: 'Regen %', chWindFc: 'Vorhergesagter Wind',
    dWind: 'Wind · letzte 24 h und Prognose', dTemp: 'Lufttemperatur · letzte 24 h', dTide: 'Gezeiten · heute und morgen (Modell)',
    dWaves: 'Wellen · heute und morgen (Modell)', dSky: 'Bewölkung und Regen (Prognose) · heute und morgen', yKnots: 'Knoten', ySky: '%',
    beaufort: ['Windstille', 'Leiser Zug', 'Leichte Brise', 'Schwache Brise', 'Mäßige Brise', 'Frische Brise', 'Starker Wind', 'Steifer Wind', 'Stürmischer Wind', 'Sturm', 'Schwerer Sturm', 'Orkanartiger Sturm', 'Orkan'],
    sectors: ['N', 'NNO', 'NO', 'ONO', 'O', 'OSO', 'SO', 'SSO', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'],
    shoreOn: 'Direkt vom Meer auf den Strand', shoreSideOn: 'Vom Meer, schräg auf den Strand', shoreSide: 'Parallel zum Ufer',
    shoreSideOff: 'Vom Land, schräg aufs Meer: Vorsicht', shoreOff: 'Vom Land aufs Meer: gefährlich',
    act_kite: 'Kite', act_beach: 'Strand', act_surf: 'Surf', uFlat: 'Keine Wellen', uBig: 'Große Wellen: nur für Erfahrene', uWindy: 'Zu viel Wind: kabbelige See', uOnshore: 'Auflandiger Wind: unsaubere Wellen', uGood: 'Gute Wellen und schwacher oder ablandiger Wind', uSmall: 'Kleine, aber saubere Wellen', gSurf: 'Ideal: Wellen ab 0,8 m, Periode ab 7 s und schwacher oder ablandiger Wind.', sChop: 'Etwas Welle: nur für Erfahrene', sSmallWaves: 'Gut, mit ein paar kleinen Wellen', act_sup: 'SUP', bRain: 'Regen wahrscheinlich', bWindy: 'Viel Wind: Sand fliegt', bBreezy: 'Lästiger Wind: Windschutz suchen', bCool: 'Kühl für den Strand', bUv: 'Schöner Tag, Sonnenschutz (UV sehr hoch)', bGood: 'Guter Strandtag', sOffshore: 'Ablandiger Wind: treibt dich vom Ufer weg', sTooWindy: 'Zu viel Wind für SUP', sWaves: 'Zu viele Wellen für SUP', sExpert: 'Grenzwertiger Wind: nur für Erfahrene', sOk: 'Gut, etwas Wind', sFlat: 'Ruhiges Wasser, ideal für SUP', kTooStrong: 'Gefährlich: zu viel Wind', kOffshore: 'Ablandiger Wind: gefährlich', kLight: 'Zu wenig Wind', kGusty: 'Sehr böig',
    kMarginal: 'Knapp: großer Kite oder Foil', kGood: 'Gute Bedingungen!', kStrong: 'Stark: nur für Könner',
  },
  pt: {
    feelsLike: 'sensação', rainProbTitle: 'Probabilidade de chuva (previsão)', rainTitle: 'Chuva medida pela estação hoje', uvTitle: 'Índice UV', raining: 'a chover',
    sponsor: 'Patrocinador', statsLink: 'Estatísticas de utilização', privacy: 'Estatísticas anónimas, sem cookies',
    privacyRec: 'Gravação de utilização ativa, com cookies', consentChange: 'Alterar', consentTitle: 'Permissão para gravar a utilização', consentText: 'Podemos gravar como usa o site para o melhorar? Usa cookies e os dados ficam no PostHog. Caso contrário, só medimos visitas e toques de forma anónima.', consentYes: 'Aceitar', consentNo: 'Não, obrigado',
    pageTitle: 'Vento em Punta Umbría',
    pageDesc: 'Vento em tempo real em Punta Umbría: nós, rajadas, direção, maré, água e ondas.',
    connecting: 'A ligar…', live: 'Ao vivo', test: 'TESTE', model: 'Modelo', modelLower: 'modelo', noData: 'Sem dados',
    stationReview: 'estação em revisão', stationNoData: 'sem dados da estação desde {t}',
    testBanner: 'Dados falsos. TEST', modelBanner: 'Estação desligada · dados de previsão, não medidos', modelBannerSince: '(sem dados desde {t})',
    wind: 'Vento', heatTitle: 'Mapa de calor da última hora: quanto mais intenso, mais tempo o vento soprou dali; a cor é a força média',
    knots: 'nós', gust: 'rajada', max: 'máx', kiteTitle: 'Condições para kite',
    gustWarn: 'Valor a rever: a rajada é menor que a média',
    temperature: 'Temperatura', temperatures: 'Temperaturas', recMax: 'Máxima de sempre', recMin: 'Mínima de sempre', todayMax: 'Máxima de hoje', todayMin: 'Mínima de hoje',
    actsTitle: 'Para que é bom momento?', radarNow: 'Radar (última hora)', radarFc: 'Previsão AEMET', radarSrc: 'Radar: RainViewer', harmSrc: 'Chuva prevista em 1 h: AEMET (HARMONIE-AROME)', forecastShort: 'previsão', nightDrink: 'Hora de beber um copo', nightSleep: 'Hora de dormir', nightAll: 'Não há luz: nem kite, nem surf, nem SUP, nem praia.', nightRise: 'Nasce o sol às {t}', nightIf: 'Quando houver luz, com este vento:', gKite: 'Ideal: 13 a 24 nós do mar ou de lado. Perigoso com vento de terra ou mais de 31 nós.', gBeach: 'Ideal: menos de 12 nós, sem chuva e mais de 18 °C.', gSup: 'Ideal: menos de 5 nós e ondas de menos de 30 cm. Cuidado com o vento de terra.', actsNote: 'Calculado com o vento medido agora, a temperatura, a chuva e as ondas.',
    cams: '📷 Câmaras ›', today: 'hoje', rec: 'rec.', air: 'ar', water: 'água', humidity: 'humidade', pressure: 'pressão', tHot: 'Muito calor: água, sombra e protetor', tCold: 'Frio para praia', tColdWater: 'Água fria: fato grosso', sunWord: 'Sol', uvWords: ['fraco', 'moderado', 'forte', 'muito forte', 'extremo'], uvAdvice: ['não é preciso proteção', 'protetor e boné ao meio-dia', 'protetor, boné e sombra ao meio-dia', 'evite o sol das 12 às 17 h', 'evite o sol ao meio-dia, queima em minutos'], skyGroup: 'Sol e nuvens', cloudsTitle: 'Cobertura de nuvens (previsão)', moonTitle: 'Lua iluminada', rainRadar: 'Chuva prevista ›', rainRadarTitle: 'Chuva prevista (AEMET)', pStable: 'estável', pRise: 'melhora', pFall: 'piora', pFallFast: 'mudança forte', weatherWord: 'Tempo', in3h: 'em 3 h', pressHelp: 'Se a pressão desce depressa costuma chegar vento ou mau tempo; se sobe, tempo mais estável.', 
    tide: 'Maré', approx: 'aprox.', highTide: 'preia-mar', lowTide: 'baixa-mar', tideHi: 'PM', tideLo: 'BM', nowWord: 'Agora', rising: '↑ sobe', falling: '↓ desce',
    day: 'Dia', sunrise: 'Nascer do sol', sunset: 'Pôr do sol',
    daylightLeft: 'restam <b>{d}</b> de luz', sunriseIn: 'o sol nasce em <b>{d}</b>', night: 'noite', daylightTotal: '{d} de luz hoje',
    cTrend: 'Tendência do vento: última hora', cFc: 'Vento previsto daqui a 1 hora', cTide: 'Maré: a subir ou a descer e altura', cLight: 'Luz que resta (ou tempo até nascer o sol)',
    last24: 'Vento das últimas 24 h', last24Long: 'Últimas 24 horas', mean: 'média',
    waves: 'Ondas', wavesAria: 'A seta indica para onde vão as ondas; ao fundo, o mapa de Punta Umbría',
    wavesTitle: 'A seta aponta para onde vão as ondas. Ao fundo, o mapa de Punta Umbría.',
    height: 'altura', period: 'período', origin: 'origem',
    share: 'Partilhar no WhatsApp',
    footer: 'Estação própria em Punta Umbría · Previsão: AEMET · Mar: E.U. Copernicus Marine Service Information (modelos, não servem para navegação)',
    close: 'Fechar', language: 'Idioma',
    shareWind: '{w} kn (rajada {g}) de {d}', shareFc: 'Em 1 h: {f} kn', shareNow: 'Punta Umbría agora: {w} nós, rajadas {g}, {d}.', shareGeneric: 'Vento em Punta Umbría:',
    chMean: 'Média', chGust: 'Rajada', chDir: 'Direção', chAir: 'Ar', chWater: 'Água', chLevel: 'Nível', chHeight: 'Altura',
    chClouds: 'Nuvens %', chRain: 'Chuva %', chWindFc: 'Vento previsto',
    dWind: 'Vento · últimas 24 h e previsão', dTemp: 'Temperatura do ar · últimas 24 h', dTide: 'Maré · hoje e amanhã (modelo)',
    dWaves: 'Ondas · hoje e amanhã (modelo)', dSky: 'Nuvens e chuva previstas · hoje e amanhã', yKnots: 'nós', ySky: '%',
    beaufort: ['Calmo', 'Aragem', 'Brisa leve', 'Brisa fraca', 'Brisa moderada', 'Brisa fresca', 'Vento forte', 'Vento muito forte', 'Ventania', 'Ventania forte', 'Tempestade', 'Tempestade violenta', 'Furacão'],
    sectors: ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'],
    shoreOn: 'De frente, do mar para a praia', shoreSideOn: 'Do mar, na diagonal para a praia', shoreSide: 'Paralelo à costa',
    shoreSideOff: 'De terra, na diagonal para o mar: cuidado', shoreOff: 'De terra para o mar: perigoso',
    act_kite: 'Kite', act_beach: 'Praia', act_surf: 'Surf', uFlat: 'Sem ondas', uBig: 'Ondas grandes: só com experiência', uWindy: 'Vento a mais: mar picado', uOnshore: 'Vento do mar: ondas desorganizadas', uGood: 'Boas ondas e vento fraco ou de terra', uSmall: 'Ondas pequenas mas limpas', gSurf: 'Ideal: ondas de 0,8 m ou mais, período de 7 s ou mais e vento fraco ou de terra.', sChop: 'Alguma onda: só com experiência', sSmallWaves: 'Bem, com umas ondas pequenas', act_sup: 'SUP', bRain: 'Chuva provável', bWindy: 'Muito vento: a areia voa', bBreezy: 'Vento incómodo: procure abrigo', bCool: 'Fresco para praia', bUv: 'Bom dia, proteja-se do sol (UV muito alto)', bGood: 'Bom dia de praia', sOffshore: 'Vento de terra: afasta-o da costa', sTooWindy: 'Vento a mais para SUP', sWaves: 'Ondas a mais para SUP', sExpert: 'Vento no limite: só com experiência', sOk: 'Bem, com algum vento', sFlat: 'Água calma, ideal para SUP', kTooStrong: 'Perigoso: vento a mais', kOffshore: 'Vento de terra: perigoso', kLight: 'Pouco vento', kGusty: 'Muito irregular',
    kMarginal: 'À justa: kite grande ou foil', kGood: 'Boas condições!', kStrong: 'Forte: só para experientes',
  },
};

// Idioma: ?lang=xx, el que eligió antes, o el del navegador (español si no hay ninguno de la lista).
function pickLang() {
  const q = new URLSearchParams(location.search).get('lang');
  const saved = (() => { try { return localStorage.getItem('lang'); } catch { return null; } })();
  const nav = (navigator.languages || [navigator.language || 'es']).map((l) => l.slice(0, 2).toLowerCase());
  return [q, saved, ...nav].find((l) => l && STR[l]) || 'es';
}
let LANG = pickLang();
const LOCALE = () => LOCALES[LANG];

// Texto traducido; {x} se sustituye por vars.x
function t(key, vars) {
  let s = (STR[LANG] && STR[LANG][key]) ?? STR.es[key] ?? key;
  if (vars && typeof s === 'string') s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
  return s;
}

// Aplica las traducciones al HTML: data-i18n (texto), data-i18n-html, data-i18n-title, data-i18n-aria
function applyStaticTexts() {
  document.documentElement.lang = LANG;
  document.title = t('pageTitle');
  const desc = document.querySelector('meta[name="description"]');
  if (desc) desc.content = t('pageDesc');
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-title]').forEach((el) => { el.setAttribute('title', t(el.dataset.i18nTitle)); });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
  const f = document.getElementById('footer-text');
  if (f) f.textContent = `${t('footer')} · ${typeof MAP_CREDIT === 'string' ? MAP_CREDIT : 'Esri, Maxar, Earthstar Geographics'}`;
  const w = document.getElementById('compass-w');
  if (w) w.textContent = t('sectors')[12];
  const ww = document.getElementById('wave-w');
  if (ww) ww.textContent = t('sectors')[12];
}
