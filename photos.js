const METRES_PER_DEGREE = Math.PI * 6_371_008.8 / 180;
const COORDINATE_SCALE = 1e6;
const COMMONS = 'https://commons.wikimedia.org';
const COMMONS_API = `${COMMONS}/w/api.php`;
const COMMONS_IMAGE_HOSTS = new Set(['thumb.wikimedia.org', 'upload.wikimedia.org']);
const DEFAULT_CORRIDOR_METRES = 800;
const DEFAULT_PHOTO_LIMIT = 8;

const CREATIVECOMMONS = 'https://creativecommons.org';
const LICENSE_HOSTS = new Set(['creativecommons.org']);

const catalog = [
  // Groningen
  catalogPhoto("Martinitoren", [53.2193, 6.568], "Andre Engels", 'by/1.0',
    '0/0d/Martini1.jpg', 250),
  catalogPhoto("Noorderplantsoen", [53.223236, 6.555539], "Ahospers", 'CC0',
    '8/82/Noorderplantsoen_13_18_11_541000.jpeg'),
  catalogPhoto("Stadspark", [53.203916, 6.53651], "Maarten1963", 'by-sa/4.0',
    'c/c8/Stadspark_20211112.jpg', 330, 'upload.wikimedia.org'),
  catalogPhoto("Reitdiep bij de stad", [53.221742, 6.540658], "Andreh123", 'by/4.0',
    '9/94/Reitdiep_Groningen.jpeg'),

  // Paterswoldsemeer en De Onlanden
  catalogPhoto("Molen De Helper", [53.177389, 6.574686], "Wutsje", 'by-sa/3.0',
    'b/b2/20091102_De_Helper_Haren_Gn_NL.jpg'),
  catalogPhoto("Boothuizen aan het Paterswoldsemeer", [53.159849, 6.566861], "JakobHosp", 'by/4.0',
    '5/53/Boothuizen_Zuidwesthoek_Paterswoldse_meer_3.jpg'),
  catalogPhoto("Friesche Veen", [53.163569, 6.582808], "Ahospers", 'CC0',
    '2/28/Cafe_Friescheveen_Haren_18_47_05_624000.jpeg'),
  catalogPhoto("Uitkijktoren De Onlanden", [53.179569, 6.536447], "Ahospers", 'by-sa/4.0',
    'd/de/Uitkijktoren_Onlanden.jpeg'),
  catalogPhoto("De Onlandsche Wijk", [53.186553, 6.483783], "Wutsje", 'by-sa/3.0',
    '8/8a/20140827_Onlandsche_Wijk_(De_Onlanden)_Dr_NL.jpg'),
  catalogPhoto("Waterberging bij het Leekstermeer", [53.165436, 6.440411], "Ahospers", 'by-sa/4.0',
    '0/0e/De_Onlanden_Leekstermeer_Waterberging_00_08_04_551000.jpeg', 330, 'upload.wikimedia.org'),
  catalogPhoto("Uitkijktoren Lettelberterdiep", [53.181392, 6.420411], "Wutsje", 'by-sa/3.0',
    '2/22/20130905_Uitkijktorentje_Lettelberterdiep-Leekstermeer_Gn_NL.jpg'),

  // Reitdiep en Winsum
  catalogPhoto("Reitdiep bij Garnwerd", [53.30539, 6.494421], "Sjaak Kempe", 'by/2.0',
    'a/a0/Garnwerd_-_Reitdiep.jpg', null, 'upload.wikimedia.org'),
  catalogPhoto("Aduarderzijl", [53.318453, 6.467127], "Baykedevries", 'by-sa/3.0',
    '3/3c/Aduarderzijl_nr.11.JPG'),
  catalogPhoto("Oude Diepje bij Winsum", [53.310903, 6.492314], "Andre Hosper", 'by-sa/4.0',
    '0/04/7555.Winsum.OudeDiepje.Reitdiep.OudeDiepje.Garnwerd_Groningen.jpg'),
  catalogPhoto("Wierdenland bij Hekkum", [53.283972, 6.508917], "Wutsje", 'by-sa/3.0',
    'a/a1/20090918_Hekkum_Winsum_Groningen_NL.jpg', 960),

  // Damsterdiep, Meerstad en Schildmeer
  catalogPhoto("Widde Meuln bij Ten Boer", [53.272628, 6.697725], "C messier", 'by-sa/4.0',
    'b/b2/Ten_Boers_windmill_1374.jpg'),
  catalogPhoto("Damsterdiep bij Ten Post", [53.296944, 6.730278], "Pieter Kuiper", 'by-sa/3.0',
    'f/f2/Ten_Post_hefbrug.JPG', 330, 'upload.wikimedia.org'),
  catalogPhoto("Kloosterkerk van Thesinge", [53.268078, 6.649196], "Bert Kaufmann", 'by/2.0',
    '8/8d/Thesinge,_Groningen,_the_Netherlands_(3936605467).jpg'),
  catalogPhoto("Woldmeer bij Meerstad", [53.223225, 6.660469], "Andre Hosper", 'by-sa/4.0',
    'e/e3/6701.WoldMeer.Meerstad.Middelbert.RecreatiePlas.jpg'),
  catalogPhoto("Fraeylemaborg", [53.21568, 6.809157], "Dickelbers", 'by-sa/3.0',
    '7/75/Fraeylemaborg_-_Slochteren_21.JPG', 330, 'upload.wikimedia.org'),
  catalogPhoto("Fietsbrug Schildjer Tilbat", [53.263005, 6.795516], "m66roepers", 'by/2.0',
    '2/24/Schildjer_Tilbat_(29237231055).jpg'),
  catalogPhoto("Schildmeer bij Steendam", [53.269908, 6.841139], "Andre Hosper", 'by/4.0',
    '6/6a/6818.Schildmeer_Recreatie_Centrum_Camping_Jachthaven_De_Otter_Steendam.jpg'),

  // Onnerpolder, Zuidlaardermeer en Drentsche Aa
  catalogPhoto("Kropswolderbuitenpolder", [53.166519, 6.701694], "Wutsje", 'by-sa/3.0',
    '3/37/20130904_Kropswolderbuitenpolder_Gn_NL_(1).jpg'),
  catalogPhoto("Gemaal Westerbroekstermadepolder", [53.168556, 6.696397], "Wutsje", 'by-sa/3.0',
    '8/8e/20130904_Gemaal_Westerbroekstermadepolder_Gn_NL.jpg'),
  catalogPhoto("Onneres bij Appèlbergen", [53.149642, 6.640417], "Ahospers", 'by/4.0',
    'c/c4/OnnerEs_Glimmen_Tranendal_Onneresweg_Dalweg_Land_van_Ons_Haren_Groningen_23_26_12_295000.jpeg'),
  catalogPhoto("Zuidlaardermeer bij Noordlaren", [53.121811, 6.668786], "Andre Hosper", 'by-sa/4.0',
    '2/27/6433.Zuidlaardermeer.Midlaren.Haven.Noordlaren.jpg'),
  catalogPhoto("Zuidlaardermeer bij De Groeve", [53.106278, 6.704211], "Andre Hosper", 'by-sa/4.0',
    '7/7f/6466.Haven.Zuidlaardermeer.Meerzicht.Haven.Noordlaren.DeGroeve.jpg'),
  catalogPhoto("Uitzicht vanaf de Kymmelsberg", [53.06805, 6.67065], "Gouwenaar", 'PD',
    'f/f9/Kymmelsberg_Schipborg.jpg'),
  catalogPhoto("Drentsche Aa bij Oudemolen", [53.043525, 6.642198], "JakobHosp", 'by/4.0',
    '2/2f/Drentse_Aa_Oudemolen_Schipborg_Blauwe_route_2.jpg'),

  // Norg
  catalogPhoto("Norgerholt", [53.058833, 6.448277], "Gouwenaar", 'PD',
    '9/99/Norgerholt.jpg', 250),
  catalogPhoto("Brink van Norg", [53.066219, 6.460968], "Fransvannes", 'by-sa/4.0',
    '6/6e/Boerderij_aan_de_Brink_te_Norg.jpg'),
];

function catalogPhoto(title, [lat, lon], credit, licenseCode, filePath, width = 330, imageHost = 'thumb.wikimedia.org') {
  const [folder, digest, filename] = filePath.split('/');
  const imageBase = `https://${imageHost}/wikipedia/commons`;
  const encoded = encodeURIComponent(filename);
  const thumb = width === null
    ? `${imageBase}/${folder}/${digest}/${encoded}`
    : `${imageBase}/thumb/${folder}/${digest}/${encoded}/${width}px-${encoded}`;
  const sourceUrl = commonsFileUrl(filename);

  if (licenseCode === 'PD') return { title, lat, lon, credit, thumb, sourceUrl, license: 'Publiek domein', licenseUrl: sourceUrl };
  if (licenseCode === 'CC0') return {
    title, lat, lon, credit, thumb, sourceUrl, license: 'CC0 1.0', licenseUrl: `${CREATIVECOMMONS}/publicdomain/zero/1.0/`,
  };
  const licenseUrl = `${CREATIVECOMMONS}/licenses/${licenseCode}/`;
  const [licenseType, version] = licenseCode.split('/');
  return { title, lat, lon, credit, thumb, sourceUrl, license: `CC ${licenseType.toUpperCase()} ${version}`, licenseUrl };
}

function routeGeometry(route) {
  const { points } = route ?? {};
  if (!points || points.length < 4 || !Number.isFinite(points[1])) return null;

  const xScale = METRES_PER_DEGREE * Math.cos(points[1] / COORDINATE_SCALE * Math.PI / 180);
  if (xScale <= 0) return null;

  const segments = [];
  let length = 0;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (let index = 0; index + 3 < points.length; index += 2) {
    const ax = points[index] / COORDINATE_SCALE * xScale;
    const ay = points[index + 1] / COORDINATE_SCALE * METRES_PER_DEGREE;
    const bx = points[index + 2] / COORDINATE_SCALE * xScale;
    const by = points[index + 3] / COORDINATE_SCALE * METRES_PER_DEGREE;
    const dx = bx - ax;
    const dy = by - ay;
    const squaredLength = dx * dx + dy * dy;
    if (!Number.isFinite(squaredLength) || squaredLength === 0) continue;

    const segmentLength = Math.sqrt(squaredLength);
    segments.push({ ax, ay, dx, dy, squaredLength, length: segmentLength, start: length });
    minX = Math.min(minX, ax, bx);
    minY = Math.min(minY, ay, by);
    maxX = Math.max(maxX, ax, bx);
    maxY = Math.max(maxY, ay, by);
    length += segmentLength;
  }

  return { segments, length, xScale, minX, minY, maxX, maxY };
}

function locatePhoto(photo, geometry, maxDistance) {
  const x = photo.lon * geometry.xScale;
  const y = photo.lat * METRES_PER_DEGREE;
  if (x < geometry.minX - maxDistance || x > geometry.maxX + maxDistance ||
      y < geometry.minY - maxDistance || y > geometry.maxY + maxDistance) return null;

  let nearestSquared = maxDistance * maxDistance;
  let distanceAlong = null;
  for (const segment of geometry.segments) {
    const dx = x - segment.ax;
    const dy = y - segment.ay;
    const fraction = Math.max(0, Math.min(1, (dx * segment.dx + dy * segment.dy) / segment.squaredLength));
    const offsetX = dx - fraction * segment.dx;
    const offsetY = dy - fraction * segment.dy;
    const squared = offsetX * offsetX + offsetY * offsetY;
    if (squared > nearestSquared || (squared === nearestSquared && distanceAlong !== null)) continue;
    nearestSquared = squared;
    distanceAlong = segment.start + fraction * segment.length;
  }

  if (distanceAlong === null) return null;
  return { ...photo, distanceAlong: Math.round(distanceAlong), distanceFrom: Math.round(Math.sqrt(nearestSquared)) };
}

function selectPhotos(photos, geometry, maxDistance, limit) {
  if (!geometry?.length || !Number.isFinite(maxDistance) || maxDistance < 0 || !Number.isInteger(limit) || limit < 1) return [];

  const closest = photos.map(photo => locatePhoto(photo, geometry, maxDistance)).filter(Boolean);
  closest.sort((a, b) => a.distanceFrom - b.distanceFrom);

  const selected = [];
  const usedSources = new Set();
  for (const photo of closest) {
    if (usedSources.has(photo.sourceUrl) || selected.some(other => Math.abs(other.distanceAlong - photo.distanceAlong) < 350)) continue;
    usedSources.add(photo.sourceUrl);
    selected.push(photo);
  }

  selected.sort((a, b) => a.distanceAlong - b.distanceAlong);
  if (selected.length <= limit) return selected;
  if (limit === 1) return [closest[0]];
  return Array.from({ length: limit }, (_, index) => selected[Math.round(index * (selected.length - 1) / (limit - 1))]);
}

// Positions in the catalog are the photographers’ recorded camera locations.
export function findRoutePhotos(route, { maxDistance = DEFAULT_CORRIDOR_METRES, limit = DEFAULT_PHOTO_LIMIT } = {}) {
  return selectPhotos(catalog, routeGeometry(route), maxDistance, limit);
}

function coarseSearchAreas(geometry) {
  // Only rounded interior search areas leave the app, even for an open route.
  const fractions = geometry.length < 10_000 ? [0.5] : [0.22, 0.5, 0.78];
  return [...new Set(fractions.map(fraction => {
    const distance = geometry.length * fraction;
    const segment = geometry.segments.find(piece => piece.start + piece.length >= distance);
    const offset = (distance - segment.start) / segment.length;
    const lon = (segment.ax + segment.dx * offset) / geometry.xScale;
    const lat = (segment.ay + segment.dy * offset) / METRES_PER_DEGREE;
    return [lat, lon].map(coordinate => (Math.round(coordinate * 50) / 50).toFixed(2)).join('|');
  }))];
}

function plainMetadata(value, maxLength) {
  if (typeof value !== 'string') return '';
  return value.replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/\s+/gu, ' ').trim().slice(0, maxLength);
}

function safeHttpsUrl(value, hosts) {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value.startsWith('//') ? `https:${value}` : value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port && hosts.has(url.hostname) ? url : null;
  } catch {
    return null;
  }
}

function commonsFileUrl(filename) {
  return `${COMMONS}/wiki/File:${encodeURIComponent(filename.replace(/ /g, '_'))}`;
}

function eligibleLicense(value) {
  if (typeof value !== 'string') return null;
  const url = safeHttpsUrl(value.replace(/^http:\/\//, 'https://'), LICENSE_HOSTS);
  if (!url) return null;
  const cc = url.pathname.match(/^\/licenses\/(by(?:-sa)?)\/(1\.0|2\.0|2\.5|3\.0|4\.0)(?:\/([a-z-]+))?\/?$/i);
  if (cc && cc[3] !== 'deed' && cc[3] !== 'legalcode') {
    const version = cc[3] ? `${cc[2]} ${cc[3].toUpperCase()}` : cc[2];
    return { license: `CC ${cc[1].toUpperCase()} ${version}`, licenseUrl: url.href };
  }
  if (/^\/publicdomain\/zero\/1\.0\/?$/.test(url.pathname)) return { license: 'CC0 1.0', licenseUrl: url.href };
  return null;
}

function parseCommonsPhoto(page) {
  const coordinate = page?.coordinates?.[0];
  const image = page?.imageinfo?.[0];
  if (!Number.isFinite(coordinate?.lat) || Math.abs(coordinate.lat) > 90 ||
      !Number.isFinite(coordinate?.lon) || Math.abs(coordinate.lon) > 180 ||
      image?.mime !== 'image/jpeg' || typeof page.title !== 'string' || !page.title.startsWith('File:')) return null;

  const thumb = safeHttpsUrl(image.thumburl, COMMONS_IMAGE_HOSTS);
  const metadata = image.extmetadata;
  const license = eligibleLicense(metadata?.LicenseUrl?.value);
  const credit = plainMetadata(metadata?.Artist?.value, 150);
  if (!thumb || !license || !credit) return null;

  const filename = page.title.slice(5);
  const description = plainMetadata(metadata?.ObjectName?.value, 110);
  const title = description || filename.replace(/\.[^.]+$/, '').replace(/_/g, ' ').slice(0, 110);
  if (!title) return null;
  return { title, lat: coordinate.lat, lon: coordinate.lon, thumb: thumb.href, sourceUrl: commonsFileUrl(filename), credit, ...license };
}

async function searchCommonsArea(coordinates, signal) {
  const query = new URLSearchParams({
    action: 'query', generator: 'geosearch', ggscoord: coordinates, ggsnamespace: '6',
    ggsradius: '2500', ggslimit: '12', prop: 'coordinates|imageinfo', iiprop: 'url|mime|extmetadata',
    iiextmetadatafilter: 'Artist|LicenseUrl|ObjectName', iiextmetadatalanguage: 'nl', iiurlwidth: '330',
    maxlag: '5', format: 'json', formatversion: '2', origin: '*',
  });
  const response = await fetch(`${COMMONS_API}?${query}`, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!response.ok) throw new Error(`Wikimedia Commons antwoordde met ${response.status}.`);
  const data = await response.json();
  if (data.error) throw new Error('Wikimedia Commons kon de fotozoekopdracht niet uitvoeren.');
  return Array.isArray(data.query?.pages) ? data.query.pages.slice(0, 12).map(parseCommonsPhoto).filter(Boolean) : [];
}

// Call only on request. The catalog remains available when Commons is unavailable.
export async function findCommonsRoutePhotos(route, {
  signal, maxDistance = DEFAULT_CORRIDOR_METRES, limit = DEFAULT_PHOTO_LIMIT, exclude = [],
} = {}) {
  const geometry = routeGeometry(route);
  if (!geometry?.length || signal?.aborted || !Number.isFinite(maxDistance) || maxDistance < 0 || !Number.isInteger(limit) || limit < 1) return [];

  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener('abort', abort, { once: true });
  const timeout = setTimeout(abort, 5500);
  try {
    const responses = await Promise.allSettled(coarseSearchAreas(geometry).map(area => searchCommonsArea(area, controller.signal)));
    if (signal?.aborted) return [];
    if (responses.every(response => response.status === 'rejected')) throw new Error('Wikimedia Commons is niet bereikbaar.');
    const excluded = new Set([...catalog, ...exclude].map(photo => photo.sourceUrl));
    const photos = responses.flatMap(response => response.status === 'fulfilled' ? response.value : []);
    return selectPhotos(photos.filter(photo => !excluded.has(photo.sourceUrl)), geometry, maxDistance, limit);
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abort);
  }
}
